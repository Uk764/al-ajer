"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateOrderStatus = exports.getAllOrders = exports.getMyOrders = exports.createOrder = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Order_1 = __importDefault(require("../models/Order"));
const Cart_1 = __importDefault(require("../models/Cart"));
const Product_1 = __importDefault(require("../models/Product"));
const User_1 = __importDefault(require("../models/User"));
const createOrder = async (req, res) => {
    const session = await mongoose_1.default.startSession();
    try {
        const { shippingAddress, phone } = req.body;
        session.startTransaction();
        const cart = await Cart_1.default.findOne({ user: req.user.id })
            .populate('items.product', 'name sellingPrice stock')
            .session(session);
        if (!cart || cart.items.length === 0) {
            await session.abortTransaction();
            return res.status(400).json({ message: 'Cart is empty' });
        }
        const orderItems = [];
        for (const item of cart.items) {
            const productDoc = await Product_1.default.findById(item.product._id).session(session);
            if (!productDoc) {
                throw new Error(`Product ${item.product.name} was not found.`);
            }
            if (productDoc.stock < item.quantity) {
                throw new Error(`Insufficient stock for ${item.product.name}.`);
            }
            productDoc.stock -= item.quantity;
            await productDoc.save({ session });
            orderItems.push({
                product: item.product._id,
                name: item.product.name,
                price: item.product.sellingPrice,
                quantity: item.quantity,
            });
        }
        const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const order = new Order_1.default({
            user: req.user.id,
            items: orderItems,
            totalAmount,
            shippingAddress,
            phone,
        });
        await order.save({ session });
        // Clear the cart after successful order creation
        cart.items = [];
        await cart.save({ session });
        await session.commitTransaction();
        res.status(201).json(order);
    }
    catch (error) {
        await session.abortTransaction();
        res.status(400).json({ message: 'Failed to create order', error });
    }
    finally {
        session.endSession();
    }
};
exports.createOrder = createOrder;
const getMyOrders = async (req, res) => {
    try {
        const orders = await Order_1.default.find({ user: req.user.id }).sort({ createdAt: -1 });
        res.status(200).json(orders);
    }
    catch (error) {
        res.status(500).json({ message: 'Failed to fetch orders', error });
    }
};
exports.getMyOrders = getMyOrders;
// Admin/staff: view all orders
const getAllOrders = async (req, res) => {
    try {
        const { status, search, dateFilter, startDate, endDate } = req.query;
        const query = {};
        // 1. Status Filter
        if (status && status !== 'all') {
            query.status = status;
        }
        // 2. Search Filter (Order ID, Customer Name, Customer Email)
        if (search) {
            const searchStr = String(search).trim();
            const userConditions = [
                { name: { $regex: searchStr, $options: 'i' } },
                { email: { $regex: searchStr, $options: 'i' } }
            ];
            const matchedUsers = await User_1.default.find({ $or: userConditions }).select('_id');
            const userIds = matchedUsers.map(u => u._id);
            const orConditions = [
                { user: { $in: userIds } }
            ];
            // If it's a valid ObjectId, search by Order ID
            if (mongoose_1.default.Types.ObjectId.isValid(searchStr)) {
                orConditions.push({ _id: new mongoose_1.default.Types.ObjectId(searchStr) });
            }
            query.$or = orConditions;
        }
        // 3. Date Filter
        if (dateFilter && dateFilter !== 'all') {
            const now = new Date();
            if (dateFilter === 'today') {
                const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                query.createdAt = { $gte: startOfToday };
            }
            else if (dateFilter === '7days') {
                const sevenDaysAgo = new Date();
                sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                query.createdAt = { $gte: sevenDaysAgo };
            }
            else if (dateFilter === '30days') {
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                query.createdAt = { $gte: thirtyDaysAgo };
            }
            else if (dateFilter === 'custom') {
                const dateRangeQuery = {};
                if (startDate) {
                    dateRangeQuery.$gte = new Date(startDate);
                }
                if (endDate) {
                    const end = new Date(endDate);
                    end.setHours(23, 59, 59, 999);
                    dateRangeQuery.$lte = end;
                }
                if (Object.keys(dateRangeQuery).length > 0) {
                    query.createdAt = dateRangeQuery;
                }
            }
        }
        // Fetch filtered orders (sorted by newest first)
        const orders = await Order_1.default.find(query)
            .populate('user', 'name email')
            .sort({ createdAt: -1 });
        // Calculate category counts based on search and date filter (ignoring status filter)
        const countFilterQuery = {};
        if (query.$or) {
            countFilterQuery.$or = query.$or;
        }
        if (query.createdAt) {
            countFilterQuery.createdAt = query.createdAt;
        }
        const countsResult = await Order_1.default.aggregate([
            { $match: countFilterQuery },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);
        const counts = {
            all: 0,
            pending: 0,
            confirmed: 0,
            shipped: 0,
            delivered: 0,
            cancelled: 0
        };
        countsResult.forEach(item => {
            if (item._id in counts) {
                counts[item._id] = item.count;
                counts.all += item.count;
            }
        });
        res.status(200).json({ orders, counts });
    }
    catch (error) {
        res.status(500).json({ message: 'Failed to fetch orders', error });
    }
};
exports.getAllOrders = getAllOrders;
// Admin/staff: update order status
const updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order_1.default.findByIdAndUpdate(req.params.id, { status }, { new: true });
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }
        res.status(200).json(order);
    }
    catch (error) {
        res.status(400).json({ message: 'Failed to update order status', error });
    }
};
exports.updateOrderStatus = updateOrderStatus;

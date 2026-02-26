const vehicleModel = require("../config/models/vehicles.models");
const Apartment = require("../config/models/apartment.models");

class VehiclesServices {
    async createVehicle(data) {
        const { category, address_number, vehicle_number } = data;

        
        const apartment = await Apartment.findOne({ address_number: address_number });
        if (!apartment) {
            throw new Error("Address apartment not found");
        }

     
        const newVehicle = new vehicleModel({
            category: category,
            apartment_address_number: address_number,
            register_date: new Date(),
            address_id: apartment._id,
            vehicle_number
        });

        return await newVehicle.save();
    }

    async getAllVehicle({
        page = 1,
        pageSize = 10,
        keyword = '',
        category,
        sort = 'register_date',
        order = 'desc'
    }) {
        try {
            const query = {};

            if (keyword) {
                const orQuery = [
                    { vehicle_number: { $regex: keyword, $options: 'i' } },
                    { category: { $regex: keyword, $options: 'i' } }
                ];
                if (!isNaN(Number(keyword))) {
                    orQuery.push({ apartment_address_number: Number(keyword) });
                }
                query.$or = orQuery;
            }

            if (category) query.category = category;

            const skip = (page - 1) * pageSize;
            const sortObj = {};
            sortObj[sort] = order === 'asc' ? 1 : -1;

            const result = await vehicleModel.aggregate([
                {
                    $lookup: {
                        from: 'apartments',
                        localField: 'address_id',
                        foreignField: '_id',
                        as: 'apartment'
                    }
                },
                { $unwind: { path: '$apartment', preserveNullAndEmptyArrays: true } },

                { $match: query },
                { $sort: sortObj },
                { $skip: skip },
                { $limit: pageSize },

                {
                    $project: {
                        id: '$_id',
                        category: 1,
                        vehicle_number: 1,
                        register_date: 1,
                        apartment_info: {
                            address_number: { $ifNull: ['$apartment.address_number', 'N/A'] },
                            block: { $ifNull: ['$apartment.block', 'N/A'] },
                            floor: { $ifNull: ['$apartment.floor', 'N/A'] },
                            type: { $ifNull: ['$apartment.type', 'N/A'] }
                        }
                    }
                }
            ]);

            const totalElements = await vehicleModel.countDocuments(query);
            const totalPages = Math.ceil(totalElements / pageSize);

            return {
                result,
                totalPages,
                totalElements
            };

        } catch (err) {
            console.error('Lỗi getAllVehicle:', err);
            throw new Error('Không thể lấy danh sách xe');
        }
    }

    async deleteVehicle(id){
        return await vehicleModel.findByIdAndDelete(id);
    }
    async getVehicleById(id){
        return await vehicleModel.find({address_id : id});
    }
    
    async findVehicleById(id){
        return await vehicleModel.findOne({_id : id});
    }
    async updateVehicle(id , data){
        const vehicle = await this.findVehicleById({_id : id});
        if(!vehicle){
            throw new Error("Vehicle not found");
    }
    return await vehicleModel.updateOne({_id: id}, { $set: data });


    }

    async findAllVehicles(keyword) {
        const regex = new RegExp(keyword, 'i');
        const vehicles = await vehicleModel.find({ vehicle_number: { $regex: regex } });
        return vehicles.map(v => ({
            id: v._id,
            category: v.category,
            vehicle_number: v.vehicle_number,
            apartment_address_number: v.apartment_address_number,
            register_date: v.register_date,
            address_id: v.address_id
        }));
    }

}

module.exports = new VehiclesServices();

'use trict'

const vehiclesServices = require('../services/vehicles.services');

class vehicleControllers {
    async createVehicle(req, res) {
        try {
            const newVehicle = await vehiclesServices.createVehicle(req.body);
            res.status(200).json({
                success: true,
                message: "Vehicle created successfully",
                data: newVehicle,
            });
        } catch (error) {
            console.error("Error creating vehicle:", error); 
            res.status(400).json({
                success: false,
                message: "Không thể thêm dữ liệu",
                error: error.message, 
            });
        }
    }

    async deleteVehicle(req, res) {
        try {
            const { id } = req.params;  
    
            if (!id) {
                return res.status(400).json({ success: false, message: "Vehicle ID is required" });
            }
    
            const deletedVehicle = await vehiclesServices.deleteVehicle(id);
    
            if (!deletedVehicle) {
                return res.status(404).json({ success: false, message: "Vehicle not found" });
            }
    
            res.status(200).json({
                success: true,
                message: "Delete vehicle successfully",
                data: deletedVehicle
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Internal Server Error",
                error: error.message
            });
        }
    }
    
    async getAllVehicleById(req,res){
        try{
            const GetVehicleById = await vehiclesServices.getVehicleById(req.params.id);
            res.status(200).json({
                success: 'true',
                message : 'get vehicle by id successfully',
                data : GetVehicleById
            })

        }catch(error){
            res.status(400).json({
                success: false,
                message: "get vehicle not found",
                error: error.message
            })
        }
    }

    async updateVehicle(req,res){
        try{
            const updateVehicle = await vehiclesServices.updateVehicle(req.params.id,req.body);
            if(!updateVehicle){
                throw new Error('vehicle not found');
            }
            res.status(200).json({
                success: 'true',
                message : 'find vehicle by id successfully',
                data : updateVehicle
            })

        }catch(error){
            res.status(400).json({
                success: false,
                message: "find vehicle not found",
                error: error.message
            })
        }
    }

    async getAllVehicles(req, res) {
        try {
            const { 
                page = 1, 
                pageSize = 10, 
                keyword = '',
                sort = 'register_date',
                order = 'desc'
            } = req.query;

            const result = await vehiclesServices.getAllVehicle({
                page: parseInt(page),
                pageSize: parseInt(pageSize),
                keyword,
                sort,
                order
            });

            res.status(200).json({
                success: true,
                message: 'Vehicles List',
                data: result.result,
                pagination: {
                    totalPages: result.totalPages,
                    totalElements: result.totalElements,
                    currentPage: parseInt(page),
                    pageSize: parseInt(pageSize)
                }
            });
        } catch(error) {
            console.log(error);
            res.status(500).send({
                success: false,
                message: "Failed to load Vehicles!"
            });
        }
    }
}

module.exports = new vehicleControllers();
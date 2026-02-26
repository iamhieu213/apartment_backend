const Apartment = require("../config/models/apartment.models");
const Resident = require("../config/models/residents.models");
const mongoose = require("mongoose")
class ApartmentService {
  // Lấy tất cả căn hộ kèm tên chủ hộ và số điện thoại
 async getAllApartments() {
  try {
    const result = await Apartment.aggregate([
      {
        $sort: { address_number: 1 }
      },
      {
        $lookup: {
          from: "residents", // Collection name (lowercase + s)
          localField: "address_number",
          foreignField: "address_number",
          as: "residents"
        }
      },
      {
        $addFields: {
          actual_member_count: { $size: "$residents" }
        }
      },
      {
        $lookup: {
          from: "residents",
          let: { addr_num: "$address_number" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$address_number", "$$addr_num"] },
                    { $eq: ["$status", "Owner"] }
                  ]
                }
              }
            },
            { $limit: 1 }
          ],
          as: "owner"
        }
      },
      {
        $project: {
          _id: 1,
          address_number: 1,
          area: 1,
          status: 1,
          type: 1,
          floor: 1,
          block: 1,
          number_of_members: "$actual_member_count", // Sử dụng số thực tế
          owner: { $ifNull: [{ $arrayElemAt: ["$owner.name", 0] }, ""] },
          owner_phone: { $ifNull: [{ $arrayElemAt: ["$owner.phone", 0] }, ""] },
          needs_update: { $ne: ["$number_of_members", "$actual_member_count"] }
        }
      }
    ]);

    // Update apartments có sự khác biệt về member count
    const apartmentsToUpdate = result.filter(apt => apt.needs_update);
    
    if (apartmentsToUpdate.length > 0) {
      const bulkOps = apartmentsToUpdate.map(apt => ({
        updateOne: {
          filter: { _id: apt._id },
          update: { number_of_members: apt.number_of_members }
        }
      }));

      await Apartment.bulkWrite(bulkOps);
      console.log(`Updated ${apartmentsToUpdate.length} apartments member counts`);
    }

    // Loại bỏ field needs_update khỏi response
    return result.map(({ needs_update, ...apartment }) => apartment);

  } catch (error) {
    console.error("Error in getAllApartments:", error);
    throw new Error(`Lỗi khi lấy danh sách căn hộ: ${error.message}`);
  }
}
  
  async getAllResidentsByAddressNumber(address_number){
    const resident = await Resident.find({
      address_number : address_number,
      status : {$ne : "Owner"}
    })
    return resident;
  }
  // Tạo căn hộ mới
  async createApartment(data) {
    try {
      const { address_number, area, status, type, floor, block } = data;

      if (!address_number || !area || !status || !type || !floor || !block) {
        throw new Error("Thiếu thông tin bắt buộc");
      }

      const existingApartment = await this.findByAddressNumber(address_number);
      if (existingApartment) {
        throw new Error("Số căn hộ đã tồn tại");
      }

      const newApartment = new Apartment(data);
      return await newApartment.save();
    } catch (error) {
      throw new Error(`Lỗi khi tạo căn hộ: ${error.message}`);
    }
  }

  // Tìm căn hộ theo address_number
  async findByAddressNumber(address_number) {
    try {
      return await Apartment.findOne({ address_number });
    } catch (error) {
      throw new Error(`Lỗi khi tìm căn hộ: ${error.message}`);
    }
  }

  // Tìm căn hộ theo ID
  async findApartmentbyId(id) {
    try {
      return await Apartment.findById(id);
    } catch (error) {
      throw new Error(`Lỗi khi tìm căn hộ: ${error.message}`);
    }
  }

  // Xoá căn hộ
  async deleteApartment(id) {
    try {
      const apartment = await this.findApartmentbyId(id);
      if (!apartment) {
        throw new Error("Không tìm thấy căn hộ");
      }

      return await Apartment.findByIdAndDelete(id);
    } catch (error) {
      throw new Error(`Lỗi khi xóa căn hộ: ${error.message}`);
    }
  }




async updateApartment(id, data) {
  try {
    const apartment = await Apartment.findById(id);
    if (!apartment) {
      throw new Error("Không tìm thấy căn hộ");
    }

    // Kiểm tra nếu đổi address_number
    if (data.address_number && data.address_number !== apartment.address_number) {
      const existingApartment = await Apartment.findOne({ address_number: data.address_number });
      if (existingApartment) {
        throw new Error("Số căn hộ mới đã tồn tại");
      }
    }

    const newAddressNumber = data.address_number || apartment.address_number;

    // Cập nhật chủ hộ nếu có
    if (data.owner) {
      let resident = null;

      if (mongoose.Types.ObjectId.isValid(data.owner)) {
        resident = await Resident.findById(data.owner);
      } else {
        resident = await Resident.findOne({ name: data.owner });
      }

      if (!resident) {
        throw new Error("Resident chủ phòng không tồn tại");
      }

      if (resident.address_number && resident.address_number !== apartment.address_number) {
        throw new Error("Resident này đã có phòng khác, không thể làm chủ phòng này");
      }

      data.owner = resident._id;

      await Resident.updateOne(
        { _id: resident._id },
        {
          $set: {
            status: "Owner",
            address_number: newAddressNumber
          }
        }
      );
    }

    // Cập nhật residents (thành viên)
    if (data.residents && Array.isArray(data.residents)) {
      for (const residentId of data.residents) {
        const resident = await Resident.findById(residentId);
        if (!resident) continue;

        // Nếu resident đang ở phòng khác thì cập nhật lại member_quantity phòng cũ
        if (resident.address_number && resident.address_number !== newAddressNumber) {
          // Giảm số thành viên của phòng cũ
          await Apartment.updateOne(
            { address_number: resident.address_number },
            { $inc: { member_quantity: -1 } }
          );
        }

        // Cập nhật address_number và status mới cho resident
        await Resident.updateOne(
          { _id: residentId },
          {
            $set: {
              status: "Family Member",
              address_number: newAddressNumber
            }
          }
        );
      }
    }

    // Tính lại member_quantity mới cho phòng hiện tại
    const memberCount = await Resident.countDocuments({ address_number: newAddressNumber });
    data.member_quantity = memberCount;

    // Cập nhật thông tin căn hộ
    const updatedApartment = await Apartment.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true }
    );

    return updatedApartment;
  } catch (error) {
    throw new Error(`Lỗi khi cập nhật căn hộ: ${error.message}`);
  }
}




}

module.exports = new ApartmentService();

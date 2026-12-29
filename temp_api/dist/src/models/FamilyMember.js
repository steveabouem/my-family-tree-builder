"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const sequelize_1 = require("sequelize");
const db_1 = __importDefault(require("../../db"));
// order of InferAttributes & InferCreationAttributes is important.
class FamilyMember extends sequelize_1.Model {
}
FamilyMember.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    email: { type: sequelize_1.DataTypes.STRING },
    node_id: { type: sequelize_1.DataTypes.STRING, allowNull: false },
    tree_id: { type: sequelize_1.DataTypes.INTEGER.UNSIGNED, allowNull: false },
    deceased: { type: sequelize_1.DataTypes.BOOLEAN, allowNull: false },
    verified_by_user: { type: sequelize_1.DataTypes.BOOLEAN, allowNull: false }, // i.e. has the person confirmed the filiation?
    user_id: { type: sequelize_1.DataTypes.INTEGER },
    occupation: { type: sequelize_1.DataTypes.STRING },
    dob: { type: sequelize_1.DataTypes.STRING },
    dod: { type: sequelize_1.DataTypes.STRING },
    first_name: { type: sequelize_1.DataTypes.STRING, allowNull: false },
    gender: { type: sequelize_1.DataTypes.ENUM('male', 'female', 'other'), allowNull: false },
    last_name: { type: sequelize_1.DataTypes.STRING, allowNull: false },
    marital_status: { type: sequelize_1.DataTypes.STRING },
    profile_url: { type: sequelize_1.DataTypes.BLOB('long') },
    description: { type: sequelize_1.DataTypes.TEXT },
    visibility: { type: sequelize_1.DataTypes.ENUM('public', 'family_only', 'private') },
    created_by_id: { type: sequelize_1.DataTypes.INTEGER },
    created_at: { type: sequelize_1.DataTypes.DATE },
    updated_at: { type: sequelize_1.DataTypes.DATE },
}, {
    timestamps: false,
    tableName: 'family_members',
    sequelize: db_1.default // passing the `sequelize` instance is required
});
exports.default = FamilyMember;

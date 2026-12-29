"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const sequelize_1 = require("sequelize");
const db_1 = __importDefault(require("../../db"));
// order of InferAttributes & InferCreationAttributes is important.
class FamilyTree extends sequelize_1.Model {
}
FamilyTree.init({
    id: {
        type: sequelize_1.DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true
    },
    created_at: {
        type: sequelize_1.DataTypes.DATE,
        allowNull: false,
        defaultValue: new Date
    },
    created_by_id: {
        type: sequelize_1.DataTypes.INTEGER,
    },
    name: {
        type: sequelize_1.DataTypes.STRING,
        allowNull: false
    },
    visibility: {
        type: sequelize_1.DataTypes.ENUM('public', 'private', 'invite_only'),
        allowNull: false,
        defaultValue: 'private',
    },
    default_generation_depth: {
        type: sequelize_1.DataTypes.INTEGER
    },
    default_anchor_family_member_id: {
        type: sequelize_1.DataTypes.INTEGER
    },
    updated_at: {
        type: sequelize_1.DataTypes.DATE
    },
    active: {
        type: sequelize_1.DataTypes.BOOLEAN,
        allowNull: false
    }
}, {
    timestamps: false,
    tableName: 'family_trees',
    sequelize: db_1.default // passing the `sequelize` instance is required
});
exports.default = FamilyTree;

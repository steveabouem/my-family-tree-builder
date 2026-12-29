"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteUser = exports.updatePassword = exports.updateUser = exports.getProfileDetailsByUserId = exports.createUser = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const sequelize_1 = require("sequelize");
const logger_1 = __importDefault(require("../utils/logger"));
const serviceHelpers_1 = require("./serviceHelpers");
const models_1 = require("../models");
const associations_1 = require("../associations");
const createUser = (userData) => __awaiter(void 0, void 0, void 0, function* () {
    const hashedPassword = (0, serviceHelpers_1.scramble)(userData.password);
    const payloadData = { email: '', userId: 0 };
    // @ts-ignore
    const response = (0, serviceHelpers_1.generateResponseData)(payloadData);
    const formattedValues = Object.assign(Object.assign({}, userData), { status: 1, password: hashedPassword, created_at: new Date });
    const fieldsValid = validateUserFields(formattedValues);
    const duplicate = yield (0, serviceHelpers_1.extractSingleDataValuesFrom)(models_1.User, { where: { email: userData.email } });
    if (duplicate) {
        logger_1.default.error('! User.create ! User already exists');
        return response;
    }
    if (fieldsValid) {
        const newUser = yield models_1.User.create(formattedValues);
        if (newUser) {
            response.code = 200;
            response.error = false;
            response.payload = { userId: newUser.id, email: newUser.email, firstName: newUser.first_name, lastName: newUser.last_name };
            response.addToSession = true;
            logger_1.default.info('New USer returns to session ', { response });
            return response;
        }
        else {
            logger_1.default.error('! User.create !', 'User wasn\'t created, unable to save');
        }
    }
    return response; //unchaged from init
});
exports.createUser = createUser;
const getProfileDetailsByUserId = (id) => __awaiter(void 0, void 0, void 0, function* () {
    let response = null;
    try {
        const user = yield models_1.User.findByPk(id, { attributes: { exclude: ['password', 'updated_at'] } });
        if (user === null || user === void 0 ? void 0 : user.dataValues) {
            const data = user.dataValues;
            const membersRecords = yield models_1.FamilyMember.findAll({
                where: {
                    [sequelize_1.Op.or]: [
                        { email: { [sequelize_1.Op.eq]: data.email } }, // user might have been invited and not have confirmed yet
                        { user_id: { [sequelize_1.Op.eq]: data.id } },
                    ]
                }
            });
            const userTrees = yield models_1.FamilyTree.findAll({
                where: { created_by_id: { [sequelize_1.Op.eq]: data.id } },
                include: [
                    { model: models_1.Collaborator, as: associations_1.associationAliases.treeCollaborators, where: { user_id: data.id }, required: false },
                    {
                        model: models_1.FamilyMember, as: associations_1.associationAliases.treeMembers, where: {
                            [sequelize_1.Op.or]: [
                                { user_id: data.id },
                                { email: (data === null || data === void 0 ? void 0 : data.email) || 'N/A' }, //email not always available
                            ]
                        }, required: false
                    },
                ],
                subQuery: false
            });
            logger_1.default.info('Retrieved user profile info', { userTrees, membersRecordsCount: membersRecords });
            response = {
                error: false,
                code: 200,
                payload: Object.assign(Object.assign({}, data), { membersRecords,
                    userTrees })
            };
        }
        else {
            logger_1.default.error('User not found: ', { id });
            response = {
                error: true,
                code: 500,
                payload: null
            };
        }
        return response;
    }
    catch (e) {
        logger_1.default.error('error ', e);
        return {
            error: true,
            code: 500,
            payload: null
        };
    }
});
exports.getProfileDetailsByUserId = getProfileDetailsByUserId;
const updateUser = (id, updateData) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = yield models_1.User.findByPk(id);
        if (!user)
            return null;
        yield user.update(updateData);
        return user;
    }
    catch (e) {
        logger_1.default.error('Failed to update user:', e);
        return null;
    }
});
exports.updateUser = updateUser;
const updatePassword = (passwordData) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const currentUser = yield models_1.User.findOne({ where: { email: passwordData.email } });
        if (!currentUser) {
            logger_1.default.error('Reset Password. No matching user');
            return null;
        }
        const newPasswordIsVerified = bcryptjs_1.default.compareSync(passwordData.password, currentUser.password);
        const passwordIsValid = passwordData.newPassword === passwordData.repeatNewPassword;
        const newPasswordIsUnused = passwordData.newPassword !== passwordData.password;
        if (passwordIsValid && newPasswordIsVerified && newPasswordIsUnused) {
            const updatedUser = yield currentUser.update({
                password: (0, serviceHelpers_1.scramble)(passwordData.newPassword)
            });
            logger_1.default.info('password changed: ', updatedUser);
            return updatedUser;
        }
        else {
            logger_1.default.error('Reset Password. Passwords not matching');
            return null;
        }
    }
    catch (e) {
        logger_1.default.error('Failed password change: ', e);
        return null;
    }
});
exports.updatePassword = updatePassword;
const deleteUser = (id) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = yield models_1.User.findByPk(id);
        if (!user)
            return false;
        yield user.destroy();
        return true;
    }
    catch (e) {
        logger_1.default.error('Failed to delete user:', e);
        return false;
    }
});
exports.deleteUser = deleteUser;
const validateUserFields = (values) => {
    if (!values.first_name) {
        logger_1.default.info('missing first_name');
        logger_1.default.error('! User.validateUserFields ! missing first_name');
        return false;
    }
    if (!values.gender) {
        logger_1.default.info('missing gender');
        logger_1.default.error('! User.validateUserFields ! missing gender');
        return false;
    }
    if (!values.email) {
        logger_1.default.info('missing email');
        logger_1.default.error('! User.validateUserFields ! missing email');
        return false;
    }
    if (!values.last_name) {
        logger_1.default.info('missing last_name');
        logger_1.default.error('! User.validateUserFields ! missing last_name');
        return false;
    }
    if (!values.password) {
        logger_1.default.info('missing password');
        logger_1.default.error('! User.validateUserFields ! missing password');
        return false;
    }
    return true;
};
const getRelatedFamilies = (id) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // const relatedFamilies = await FamilyTree.count({
        //   where: {
        //     members: 
        //   }
        // }) // familytree service has something already
        // return relatedFamilies || [];
    }
    catch (e) {
        logger_1.default.error('Failed to get related families:', e);
        return [];
    }
});

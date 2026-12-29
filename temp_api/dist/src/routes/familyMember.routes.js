"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middlewares_1 = require("./middlewares");
const routeHelpers_1 = require("./routeHelpers");
const familyMember_1 = require("../services/familyMember");
const router = (0, express_1.Router)();
router.get("/:id", middlewares_1.authCheck, (req, res) => {
    const id = parseInt(req.params.id);
    const sessionUser = (0, routeHelpers_1.getSessionUser)(req);
    const userId = (sessionUser === null || sessionUser === void 0 ? void 0 : sessionUser.userId) || 0;
    (0, routeHelpers_1.sendRouteHandlerResponse)({ id, requester: userId }, familyMember_1.getMemberById, res, "getMember", req);
});
router.get('/:id/bloodline', middlewares_1.authCheck, (req, res) => {
    const currentUSer = (0, routeHelpers_1.getSessionUser)(req) || { userId: 1 };
    const memberId = Number(req.params.id);
    (0, routeHelpers_1.sendRouteHandlerResponse)(memberId, familyMember_1.getBloodline, res, 'getBloodline');
});
exports.default = router;

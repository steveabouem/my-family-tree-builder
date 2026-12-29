"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../services/auth");
// import { getProfileDetailsByUserId } from "../services/user";
const routeHelpers_1 = require("./routeHelpers");
const router = (0, express_1.Router)();
router.post('/register', (req, res) => {
    (0, routeHelpers_1.sendRouteHandlerResponse)(req.body, auth_1.register, res, 'Register', req);
});
// router.get('/:id', (req: Request<{ id: string }, {}, {}, {}>, res: Response) => {
//   const id = parseInt(req.params.id);
//   sendRouteHandlerResponse<number, AuthenticationResponse | null>(id, getProfileDetailsByUserId, res, 'Get user');
// });
router.post('/login', (req, res) => {
    (0, routeHelpers_1.sendRouteHandlerResponse)(req.body, auth_1.login, res, 'Login', req);
});
router.post('/logout', (req, res, next) => {
    try {
        req.session.destroy((err) => {
            if (err) {
                return res.status(500).json({ error: "Failed to destroy session", err });
            }
            res.clearCookie(process.env.COOKIE_NAME, {
                httpOnly: true,
                secure: true,
                sameSite: "lax",
            });
            return res.status(200).json({ message: "Logged out successfully" });
        });
    }
    catch (e) {
        res.status(500);
        res.json('failed');
    }
});
router.post('/user/:id', (req, res) => {
    const userId = parseInt(req.params.id);
    (0, routeHelpers_1.sendRouteHandlerResponse)(Object.assign(Object.assign({}, req.body), { userId }), auth_1.updateUser, res, 'update user');
});
exports.default = router;

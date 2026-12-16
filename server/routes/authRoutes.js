import { Router } from 'express';
import { login, register, verifySignup } from '../controllers/authController.js';

const authRoutes = Router();

function postOnly(_req, res) {
  res.set('Allow', 'POST').status(405).json({ error: 'Use POST for this endpoint.' });
}

authRoutes.post('/register', register);
authRoutes.all('/register', postOnly);
authRoutes.post('/verify', verifySignup);
authRoutes.all('/verify', postOnly);
authRoutes.post('/login', login);
authRoutes.all('/login', postOnly);

export default authRoutes;

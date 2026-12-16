import { Router } from 'express';
import {
  createMyProfile,
  deleteMyProfile,
  getMyProfile,
  replaceMyProfile,
  updateMyProfile,
} from '../controllers/profileController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const profileRoutes = Router();

function methodNotAllowed(allowedMethods) {
  return (_req, res) => {
    res.set('Allow', allowedMethods).status(405).json({
      error: `Use one of these methods: ${allowedMethods}.`,
    });
  };
}

profileRoutes.get('/me', requireAuth, getMyProfile);
profileRoutes.put('/me', requireAuth, replaceMyProfile);
profileRoutes.patch('/me', requireAuth, updateMyProfile);
profileRoutes.delete('/me', requireAuth, deleteMyProfile);
profileRoutes.all('/me', methodNotAllowed('GET, PUT, PATCH, DELETE'));

profileRoutes.post('/', requireAuth, createMyProfile);
profileRoutes.all('/', methodNotAllowed('POST'));

export default profileRoutes;

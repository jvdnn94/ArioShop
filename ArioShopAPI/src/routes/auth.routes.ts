
import { Router } from 'express';
import {login,register} from '../controllers/auth.controller';
import {loginSchema,registerSchema} from '../validators/auth.validator';
import { validateMW } from '../middlewares/validate.middleware';


const router = Router();

router.post(
  '/register',
  validateMW(registerSchema),
  register
);

router.post(
  '/login',
  validateMW(loginSchema),
  login
);

 
export default router;

import { Router } from 'express';
import { validateQuery, validateParams } from '../middleware/validate.js';
import { listMenuQuerySchema, menuIdParamSchema } from '../validation/schemas.js';
import * as menuController from '../controllers/menu.controller.js';

const router = Router();

/**
 * GET /api/menu                 list + filter menu items
 * GET /api/menu/categories      distinct categories with counts
 * GET /api/menu/:id             single item
 *
 * `/categories` is declared before `/:id` — otherwise Express would match
 * "categories" as an id and the ObjectId validator would 422.
 */
router.get('/', validateQuery(listMenuQuerySchema), menuController.getMenu);
router.get('/categories', menuController.getCategories);
router.get('/:id', validateParams(menuIdParamSchema), menuController.getMenuItem);

export default router;

import asyncHandler from '../middleware/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as menuService from '../services/menu.service.js';

/**
 * Controllers stay thin on purpose: read validated input, call a service,
 * shape the response. No business rules live here.
 */

export const getMenu = asyncHandler(async (req, res) => {
  const { items, meta } = await menuService.listMenuItems(req.validatedQuery);
  return sendSuccess(res, { data: items, meta });
});

export const getMenuItem = asyncHandler(async (req, res) => {
  const item = await menuService.getMenuItemById(req.params.id);
  return sendSuccess(res, { data: item });
});

export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await menuService.listCategories();
  return sendSuccess(res, { data: categories });
});

export default { getMenu, getMenuItem, getCategories };

import { z } from 'zod';
import { paginationShape, searchSchema } from '../../utils/schemas.js';

export const ORDER_STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_METHODS = ['cod', 'card'];

const addressPart = (max) => z.string().trim().min(1).max(max);

/** "ul. Marszałkowska 28, 00-576 Warsaw, Poland" — still stored in Orders.Address. */
export function formatAddress({ street, postalCode, city, country }) {
  return `${street}, ${postalCode} ${city}, ${country}`;
}

// Either the legacy single `address` string, or the four fields the checkout form sends.
export const checkoutBody = z
  .object({
    name: z.string().trim().min(2).max(100).optional(), // recipient; defaults to the user's name
    address: z.string().trim().min(5).max(300).optional(),
    street: addressPart(200).optional(),
    postalCode: addressPart(20).optional(),
    city: addressPart(80).optional(),
    country: addressPart(80).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).default('cod'),
  })
  .superRefine((body, ctx) => {
    const partNames = ['street', 'postalCode', 'city', 'country'];
    const anyPart = partNames.some((field) => body[field]);
    if (!anyPart) {
      if (!body.address) {
        ctx.addIssue({
          code: 'custom',
          path: ['address'],
          message: 'Too small: expected string to have >=5 characters',
        });
      }
      return;
    }
    for (const field of partNames) {
      if (!body[field]) {
        ctx.addIssue({ code: 'custom', path: [field], message: 'Required' });
      }
    }
    if (partNames.every((field) => body[field]) && formatAddress(body).length > 300) {
      ctx.addIssue({
        code: 'custom',
        path: ['street'],
        message: 'The full address must be at most 300 characters',
      });
    }
  })
  .transform((body) => {
    if (body.street && body.postalCode && body.city && body.country) {
      return { ...body, address: formatAddress(body) };
    }
    return body;
  });

export const adminOrdersQuery = z.object({
  ...paginationShape,
  status: z.enum(ORDER_STATUSES).optional(),
  q: searchSchema.optional(),
});

export const statusBody = z.object({ status: z.enum(ORDER_STATUSES) });

/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as aligo from "../aligo.js";
import type * as analytics from "../analytics.js";
import type * as banners from "../banners.js";
import type * as categories from "../categories.js";
import type * as contracts from "../contracts.js";
import type * as deliveryCredentials from "../deliveryCredentials.js";
import type * as discord from "../discord.js";
import type * as floatings from "../floatings.js";
import type * as gallery from "../gallery.js";
import type * as hqPassword from "../hqPassword.js";
import type * as hqSessions from "../hqSessions.js";
import type * as http from "../http.js";
import type * as inquiries from "../inquiries.js";
import type * as instagram from "../instagram.js";
import type * as landingPages from "../landingPages.js";
import type * as materials from "../materials.js";
import type * as notices from "../notices.js";
import type * as orders from "../orders.js";
import type * as partners from "../partners.js";
import type * as payments from "../payments.js";
import type * as pieLeadCore from "../pieLeadCore.js";
import type * as pieMeta from "../pieMeta.js";
import type * as pieV4 from "../pieV4.js";
import type * as popups from "../popups.js";
import type * as products from "../products.js";
import type * as smsSettings from "../smsSettings.js";
import type * as storeInquiries from "../storeInquiries.js";
import type * as stores from "../stores.js";
import type * as targets from "../targets.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  aligo: typeof aligo;
  analytics: typeof analytics;
  banners: typeof banners;
  categories: typeof categories;
  contracts: typeof contracts;
  deliveryCredentials: typeof deliveryCredentials;
  discord: typeof discord;
  floatings: typeof floatings;
  gallery: typeof gallery;
  hqPassword: typeof hqPassword;
  hqSessions: typeof hqSessions;
  http: typeof http;
  inquiries: typeof inquiries;
  instagram: typeof instagram;
  landingPages: typeof landingPages;
  materials: typeof materials;
  notices: typeof notices;
  orders: typeof orders;
  partners: typeof partners;
  payments: typeof payments;
  pieLeadCore: typeof pieLeadCore;
  pieMeta: typeof pieMeta;
  pieV4: typeof pieV4;
  popups: typeof popups;
  products: typeof products;
  smsSettings: typeof smsSettings;
  storeInquiries: typeof storeInquiries;
  stores: typeof stores;
  targets: typeof targets;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};

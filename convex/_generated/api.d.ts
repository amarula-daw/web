/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as analytics from "../analytics.js";
import type * as analyticsRollup from "../analyticsRollup.js";
import type * as awma from "../awma.js";
import type * as battleRules from "../battleRules.js";
import type * as battles from "../battles.js";
import type * as cloud from "../cloud.js";
import type * as cloudRules from "../cloudRules.js";
import type * as crons from "../crons.js";
import type * as entitlements from "../entitlements.js";
import type * as licenses from "../licenses.js";
import type * as liveSessionRules from "../liveSessionRules.js";
import type * as liveSessions from "../liveSessions.js";
import type * as marketplace from "../marketplace.js";
import type * as rateLimits from "../rateLimits.js";
import type * as roadmap from "../roadmap.js";
import type * as roadmapRules from "../roadmapRules.js";
import type * as server from "../server.js";
import type * as uploads from "../uploads.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  analytics: typeof analytics;
  analyticsRollup: typeof analyticsRollup;
  awma: typeof awma;
  battleRules: typeof battleRules;
  battles: typeof battles;
  cloud: typeof cloud;
  cloudRules: typeof cloudRules;
  crons: typeof crons;
  entitlements: typeof entitlements;
  licenses: typeof licenses;
  liveSessionRules: typeof liveSessionRules;
  liveSessions: typeof liveSessions;
  marketplace: typeof marketplace;
  rateLimits: typeof rateLimits;
  roadmap: typeof roadmap;
  roadmapRules: typeof roadmapRules;
  server: typeof server;
  uploads: typeof uploads;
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

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};

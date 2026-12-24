import { drainOnShutdown } from "./graceful";
import { apiReference } from "@scalar/express-api-reference";
import cors from "cors";
import express, { Request, RequestHandler, Response } from "express";
import * as http from "http";
import { swaggerSpec } from "../../swagger/config";
import { FunctionExpress } from "./Express.interface";

/**
 * An error that carries its own status and a body for the caller: a bad parameter (400), a day with
 * no rows (404), an upstream that failed on purpose-built terms (/ai/insights: 502, 503). Anything
 * else is a 500 and is logged as one. Duck-typed on
 * purpose: `index.ts` throws its own `ValidationError`, and `get()` used to turn it into a 500
 * (`/ping?date=abc` answered with mongoose's cast message).
 */
export function isApiError(error: any): error is { statusCode: number; details: unknown } {
  return (
    !!error &&
    typeof error.statusCode === "number" &&
    error.statusCode >= 400 &&
    error.statusCode < 600 &&
    error.details !== undefined
  );
}

class Express {
  private port: number;
  private app: express.Application = express();
  private baseUrl: string;

  constructor(port: number, baseUrl: string) {
    this.baseUrl = baseUrl;
    this.port = port;
    const origin = process.env.origin;
    console.log("ORIGIN", origin);

    // Configure CORS to avoid Vary: * headers
    this.app.use(
      cors({
        origin: origin || "*",
        credentials: false,
        optionsSuccessStatus: 200, // Some legacy browsers choke on 204
      })
    );

    // Add middleware to ensure cache-friendly headers
    this.app.use((req, res, next) => {
      // Remove problematic Vary headers that could include *
      res.removeHeader("Vary"); // Set cache-friendly headers for API responses
      res.set({
        "Cache-Control": "public, max-age=5, s-maxage=5", // 5 seconds
        Vary: "Accept-Encoding", // Only vary on encoding, not on everything
      });
      next();
    });

    this.app.use(express.json({ limit: "50mb" }));
    this.app.set("trust proxy", true);
    this.app.use(express.urlencoded({ extended: false }));
    
    // Serve static files (favicon, etc.)
    this.app.use('/public', express.static('public'));
    
    this.setupSwagger();
    this.start();
  }

  public getApp(): express.Application {
    return this.app;
  }

  private setupSwagger(): void {
    // Serve OpenAPI JSON endpoint
    this.app.get(`${this.baseUrl}api-docs.json`, (req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/json');
      res.send(swaggerSpec);
    });

    // Serve Scalar API Reference
    this.app.use(
      `${this.baseUrl}api-docs`,
      apiReference({
        url: `${this.baseUrl}api-docs.json`,
        theme: 'purple',
        layout: 'modern',
        darkMode: true,
        defaultOpenAllTags: false,
        hideModels: false,
        persistAuth: true,
        defaultHttpClient: {
          targetKey: 'shell',
          clientKey: 'curl',
        },
        metaData: {
          title: 'Cambio Uruguay API Documentation',
          description: 'API completa para obtener tipos de cambio y información de casas de cambio en Uruguay',
          ogTitle: 'Cambio Uruguay API',
          ogDescription: 'Tipos de cambio actualizados en tiempo real para Uruguay',
        },
        favicon: '/public/favicon.ico',
      })
    );

    console.log(`📚 API documentation available at: http://localhost:${this.port}${this.baseUrl}api-docs`);
  }
  public getJson(requestUrl: string, f: FunctionExpress): void {
    this.app.get(`${this.baseUrl}${requestUrl}`, async (req: Request, res: Response) => {
      // Ensure cache-friendly headers for API responses
      res.removeHeader("Vary");
      res.set({
        "Cache-Control": "public, max-age=5, s-maxage=5",
        Vary: "Accept-Encoding",
        "Content-Type": "application/json",
      });

      try {
        const result: any = await f(req, res);
        if (result?.error) {
          return res.status(500).json(result);
        }
        res.json(result);
      } catch (error: any) {
        if (isApiError(error)) return res.status(error.statusCode).json(error.details);
        
        // Handle other errors with user-friendly messages
        const errorResponse = {
          error: error.message || 'Internal server error',
          timestamp: new Date().toISOString()
        };
        
        console.error('API Error:', error);
        return res.status(500).json(errorResponse);
      }
    });
  }

  /**
   * `server.get(url, handler)` or, with guards in front like Express itself,
   * `server.get(url, adminAuth(), handler)`: every argument but the last runs first and can end the
   * request (the /debug/* routes sit behind the admin token this way).
   */
  public get(requestUrl: string, ...chain: [...RequestHandler[], any]): void {
    const f = chain[chain.length - 1];
    const guards = chain.slice(0, -1) as RequestHandler[];
    this.app.get(`${this.baseUrl}${requestUrl}`, ...guards, async (req: Request, res: Response) => {
      try {
        await f(req, res);
      } catch (e: any) {
        if (isApiError(e)) {
          if (!res.headersSent) res.status(e.statusCode).json(e.details);
          return;
        }
        console.error(`Error in GET /${requestUrl}:`, e?.message || e);
        if (!res.headersSent) {
          res.status(500).json({
            error: e?.message || 'Internal server error',
            timestamp: new Date().toISOString()
          });
        }
      }
    });
  }

  public postJson(requestUrl: string, f: FunctionExpress): void {
    this.app.post(`${this.baseUrl}${requestUrl}`, async (req: Request, res: Response) => {
      // Ensure cache-friendly headers
      res.removeHeader("Vary");
      res.set({
        "Content-Type": "application/json",
        Vary: "Accept-Encoding",
      });

      try {
        const result: any = await f(req);
        res.json(result);
      } catch (error: any) {
        if (isApiError(error)) return res.status(error.statusCode).json(error.details);
        
        // Handle other errors with user-friendly messages
        const errorResponse = {
          error: error.message || 'Internal server error',
          timestamp: new Date().toISOString()
        };
        
        console.error('API Error:', error);
        return res.status(500).json(errorResponse);
      }
    });
  }

  /**
   * Last in the chain, after every route: what no route answered gets JSON like the rest of the API.
   * Until 21/12/2026 (break-it) any unknown path, `/exchanges/brou/%2e%2e` included, answered with
   * Express's HTML page «Cannot GET /…», and a malformed JSON body with its HTML stack page: an
   * integrator parsing JSON got a parse error instead of a status that says what to fix.
   */
  public finish(): void {
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({ error: "Not found", path: req.path });
    });
    this.app.use((err: any, req: Request, res: Response, next: (e?: unknown) => void) => {
      if (res.headersSent) return next(err);
      const status = Number(err?.status ?? err?.statusCode);
      if (Number.isInteger(status) && status >= 400 && status < 500) {
        return res.status(status).json({ error: err?.expose && err?.message ? err.message : "Bad request" });
      }
      console.error("API Error:", err?.message || err);
      return res.status(500).json({ error: "Internal server error", timestamp: new Date().toISOString() });
    });
  }

  async start() {
    const server = http.createServer(this.app);
    server.listen(this.port, () => {
      console.log("Express server listening on port " + this.port);
    });
    drainOnShutdown(server);
    server.on("error", function (e) {
      console.log(`Not connected to express ${e.message}`);
    });
  }
}

export default Express;

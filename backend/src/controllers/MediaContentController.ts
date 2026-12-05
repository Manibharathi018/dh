import { NextFunction, Request, Response } from "express";
import { ICloudinaryService } from "../services/CloudinaryService";
import { MediaContentService } from "../services/MediaContentService";
import { parsePositiveIntParam } from "./requestHelpers";

export class MediaContentController {
  constructor(
    private readonly mediaContentService: MediaContentService,
    private readonly cloudinaryService?: ICloudinaryService
  ) {}

  public getBanners = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.mediaContentService.getBanners());
    } catch (err) {
      next(err);
    }
  };

  public getReviewVideos = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.mediaContentService.getReviewVideos());
    } catch (err) {
      next(err);
    }
  };

  public getExperienceCollection = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.mediaContentService.getExperienceCollection());
    } catch (err) {
      next(err);
    }
  };

  public addBanner = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const media = await this.mediaContentService.addBanner(req.body?.address);
      res.status(200).json(media);
    } catch (err) {
      next(err);
    }
  };

  public addReviewVideo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const media = await this.mediaContentService.addReviewVideo(req.body?.address);
      res.status(200).json(media);
    } catch (err) {
      next(err);
    }
  };

  public addExperienceCollection = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const media = await this.mediaContentService.addExperienceCollection(req.body?.address);
      res.status(200).json(media);
    } catch (err) {
      next(err);
    }
  };

  public deleteMedia = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const deleted = await this.mediaContentService.deleteMedia(id);
      if (!deleted) {
        res.status(404).send();
        return;
      }
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  /**
   * Server-side Cloudinary upload signing for admin uploads (never exposes API secret).
   */
  public signUpload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.cloudinaryService || !this.cloudinaryService.isConfigured()) {
        res.status(503).json({
          status: 503,
          message: "Cloudinary server credentials are not configured",
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const folder = typeof req.body?.folder === "string" ? req.body.folder : "dhanya";
      res.status(200).json(this.cloudinaryService.generateSignedUploadParams(folder));
    } catch (err) {
      next(err);
    }
  };
}

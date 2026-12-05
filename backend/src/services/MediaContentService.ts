import { IllegalArgumentException } from "../exceptions/AppError";
import { MediaContentEntity } from "../models";
import { IMediaContentRepository } from "../repositories/interfaces";
import { ICloudinaryService } from "./CloudinaryService";

export class MediaContentService {
  constructor(
    private readonly mediaContentRepository: IMediaContentRepository,
    private readonly cloudinaryService?: ICloudinaryService
  ) {}

  private validateAddress(address: string | undefined): string {
    if (!address || !address.trim()) {
      throw new IllegalArgumentException("Media address URL is required");
    }
    if (!address.startsWith("http://") && !address.startsWith("https://")) {
      throw new IllegalArgumentException(`Invalid address URL: ${address}`);
    }
    return address;
  }

  public async getBanners(): Promise<MediaContentEntity[]> {
    return this.mediaContentRepository.findBanners();
  }

  public async getReviewVideos(): Promise<MediaContentEntity[]> {
    return this.mediaContentRepository.findReviewVideos();
  }

  public async getExperienceCollection(): Promise<MediaContentEntity[]> {
    return this.mediaContentRepository.findExperienceCollection();
  }

  public async addBanner(address: string | undefined): Promise<MediaContentEntity> {
    const valid = this.validateAddress(address);
    return this.mediaContentRepository.create({
      address: valid,
      isbannerimage: true,
      isreviewvideo: false,
      isexperiencecollection: false,
    });
  }

  public async addReviewVideo(address: string | undefined): Promise<MediaContentEntity> {
    const valid = this.validateAddress(address);
    return this.mediaContentRepository.create({
      address: valid,
      isbannerimage: false,
      isreviewvideo: true,
      isexperiencecollection: false,
    });
  }

  public async addExperienceCollection(address: string | undefined): Promise<MediaContentEntity> {
    const valid = this.validateAddress(address);
    return this.mediaContentRepository.create({
      address: valid,
      isbannerimage: false,
      isreviewvideo: false,
      isexperiencecollection: true,
    });
  }

  public async deleteMedia(id: number): Promise<boolean> {
    const existing = await this.mediaContentRepository.findById(id);
    if (!existing) {
      return false;
    }
    const deleted = await this.mediaContentRepository.deleteById(id);
    if (deleted && this.cloudinaryService) {
      await this.cloudinaryService.deleteAssetByUrl(existing.address);
    }
    return deleted;
  }
}

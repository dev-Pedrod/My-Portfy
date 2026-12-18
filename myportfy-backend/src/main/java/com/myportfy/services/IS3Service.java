package com.myportfy.services;

/**
 * Provedor S3 de imagens. Mantido como tipo próprio (fallback do
 * Cloudinary); o restante do código injeta {@link IImageStorageService}.
 */
public interface IS3Service extends IImageStorageService {
}

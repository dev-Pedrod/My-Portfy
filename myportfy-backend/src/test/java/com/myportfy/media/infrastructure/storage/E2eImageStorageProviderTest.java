package com.myportfy.media.infrastructure.storage;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.net.URI;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class E2eImageStorageProviderTest {

    private final E2eImageStorageProvider provider = new E2eImageStorageProvider();

    @Test
    void uploadReturnsDeterministicLocalUrlWithoutExternalCall() {
        URI uri = provider.uploadFile(
                new ByteArrayInputStream(new byte[]{1, 2, 3}), "POST-abc", "image/jpeg");
        assertEquals("http://localhost:3000/e2e-images/POST-abc.jpg", uri.toString());
        assertTrue(provider.owns(uri.toString()));
        assertFalse(provider.owns("https://res.cloudinary.com/x/image/upload/y.jpg"));
    }

    @Test
    void winsOverRealProvidersInE2eProfile() {
        assertTrue(provider.isConfigured());
        assertTrue(provider.priority() < 10);
    }
}

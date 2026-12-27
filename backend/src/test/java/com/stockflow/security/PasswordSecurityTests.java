package com.stockflow.security;

import com.stockflow.config.PasswordConfig;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;

class PasswordSecurityTests {

    private final PasswordEncoder encoder =
            new PasswordConfig().passwordEncoder();

    @Test
    void passwordShouldBeHashed() {
        String rawPassword = "StockFlow@Test123";
        String hashedPassword = encoder.encode(rawPassword);

        assertNotEquals(rawPassword, hashedPassword);
    }

    @Test
    void correctPasswordShouldMatch() {
        String rawPassword = "StockFlow@Test123";

        assertTrue(encoder.matches(
                rawPassword,
                encoder.encode(rawPassword)));
    }

    @Test
    void incorrectPasswordShouldNotMatch() {
        String hashedPassword =
                encoder.encode("StockFlow@Test123");

        assertFalse(encoder.matches(
                "WrongPassword123",
                hashedPassword));
    }

    @Test
    void samePasswordShouldProduceDifferentHashes() {
        String rawPassword = "StockFlow@Test123";

        String firstHash = encoder.encode(rawPassword);
        String secondHash = encoder.encode(rawPassword);

        assertNotEquals(firstHash, secondHash);
        assertTrue(encoder.matches(rawPassword, firstHash));
        assertTrue(encoder.matches(rawPassword, secondHash));
    }
}

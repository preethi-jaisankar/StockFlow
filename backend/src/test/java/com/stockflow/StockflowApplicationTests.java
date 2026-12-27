package com.stockflow;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
    "JWT_SECRET=U3RvY2tGbG93VGVzdFNlY3JldEtleUZvckp1bml0VGVzdGluZzEyMzQ1Njc4OTA="
})
@org.springframework.context.annotation.Import(TestcontainersConfiguration.class)
class StockflowApplicationTests {

    @Test
    void contextLoads() {
    }
}
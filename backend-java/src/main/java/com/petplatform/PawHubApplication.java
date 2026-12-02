package com.petplatform;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class PawHubApplication {

    public static void main(String[] args) {
        SpringApplication.run(PawHubApplication.class, args);
    }
}

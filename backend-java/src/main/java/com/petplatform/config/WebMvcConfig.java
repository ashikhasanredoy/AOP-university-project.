package com.petplatform.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final ActivityLogInterceptor activityLogInterceptor;

    public WebMvcConfig(ActivityLogInterceptor activityLogInterceptor) {
        this.activityLogInterceptor = activityLogInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(activityLogInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns("/static/**", "/media/**", "/uploads/**", "/ws/**");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/static/**")
                .addResourceLocations("classpath:/static/");

        registry.addResourceHandler("/admin/static/**")
                .addResourceLocations("classpath:/static/admin/");

        registry.addResourceHandler("/media/**")
                .addResourceLocations("file:uploads/", "file:../uploads/", "classpath:/static/media/");

        registry.addResourceHandler("/uploads/**")
                .addResourceLocations("file:uploads/", "file:../uploads/");
    }
}

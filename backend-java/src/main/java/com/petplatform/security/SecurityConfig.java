package com.petplatform.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Autowired
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(org.springframework.security.config.Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Strictly Admin-only REST APIs
                        .requestMatchers(
                                "/api/admin/**",
                                "/api/accounts/users/**",
                                "/accounts/users/**",
                                "/accounts/analytics/**",
                                "/shelters/admin/**",
                                "/api/vet/admin/**",
                                "/api/products/admin/**"
                        ).hasRole("ADMIN")

                        // Admin portal and login
                        .requestMatchers("/admin/login", "/admin/login/", "/admin/logout", "/admin/logout/").permitAll()
                        .requestMatchers("/static/**", "/admin/static/**", "/admin/css/**", "/admin/js/**", "/media/**", "/uploads/**").permitAll()
                        .requestMatchers("/admin/**").permitAll() // Handled via cookie token checks in AdminWebViewController
                        
                        // Auth APIs
                        .requestMatchers(
                                "/api/auth/**",
                                "/api/accounts/register/**",
                                "/api/accounts/login/**",
                                "/api/accounts/token/refresh/**",
                                "/api/accounts/forgot-password/**",
                                "/api/accounts/verify-code/**",
                                "/api/accounts/reset-password/**",
                                "/api/accounts/stats/**"
                        ).permitAll()
                        
                        // Public read routes
                        .requestMatchers(HttpMethod.GET, "/api/pets/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/shelters/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/products/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/veterinary/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/vet/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/appointments/bookings/slots/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/bookings/track/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/bootcamps/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/reviews/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health-blogs/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/animal-hospitals/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/core/**").permitAll()
                        
                        // WebSockets
                        .requestMatchers("/ws/**").permitAll()
                        
                        // All other APIs require authentication
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}

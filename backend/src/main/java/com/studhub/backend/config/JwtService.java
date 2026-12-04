package com.studhub.backend.config;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final JwtEncoder encoder;
    private final long minutes;

    public JwtService(JwtEncoder encoder,
                      @Value("${studhub.jwt.expiration-minutes:120}") long minutes) {
        this.encoder = encoder;
        this.minutes = minutes;
    }

    public String generer(int matricule) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("studhub")
            .issuedAt(now)
            .expiresAt(now.plus(minutes, ChronoUnit.MINUTES))
            .subject(String.valueOf(matricule))
            .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
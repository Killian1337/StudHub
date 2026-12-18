package com.studhub.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

@DisplayName("JwtService — génération, signature HS256, falsification et expiration")
class JwtServiceTest {

    private static final String SECRET = "cle-secrete-de-test-studhub-super-longue-32-chars";
    private static final String AUTRE_SECRET = "autre-cle-attaquant-totalement-differente-32-chars";

    private static JwtEncoder encoder(String secret) {
        SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    private static JwtDecoder decoder(String secret) {
        SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }

    @Test
    @DisplayName("generer : produit un JWT HS256 valide avec sub=matricule, iss=studhub et expiration future")
    void genererTokenValide() {
        JwtService jwtService = new JwtService(encoder(SECRET), 120);

        String token = jwtService.generer(21001);
        Jwt decoded = decoder(SECRET).decode(token);

        assertThat(decoded.getSubject()).isEqualTo("21001");
        assertThat(decoded.getClaimAsString("iss")).isEqualTo("studhub");
        assertThat(decoded.getExpiresAt()).isAfter(Instant.now());
    }

    @Test
    @DisplayName("rejet d'un JWT signé avec une autre clé (tentative de forge)")
    void rejetteTokenSigneParAutreCle() {
        JwtService attaquant = new JwtService(encoder(AUTRE_SECRET), 120);
        String fauxToken = attaquant.generer(21001);

        assertThatThrownBy(() -> decoder(SECRET).decode(fauxToken))
            .isInstanceOf(JwtException.class);
    }

    @Test
    @DisplayName("rejet d'un JWT dont le payload (sub) a été falsifié sans re-signer")
    void rejetteTokenPayloadAltere() {
        JwtService jwtService = new JwtService(encoder(SECRET), 120);
        String[] parts = jwtService.generer(21002).split("\\.");

        String payloadOriginal = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        String payloadFalsifie = payloadOriginal.replace("21002", "21001");
        String fauxPayloadB64 = Base64.getUrlEncoder().withoutPadding()
            .encodeToString(payloadFalsifie.getBytes(StandardCharsets.UTF_8));
        String tokenAltere = parts[0] + "." + fauxPayloadB64 + "." + parts[2];

        assertThatThrownBy(() -> decoder(SECRET).decode(tokenAltere))
            .isInstanceOf(JwtException.class);
    }

    @Test
    @DisplayName("rejet d'un JWT expiré")
    void rejetteTokenExpire() {
        Instant passe = Instant.now().minus(10, ChronoUnit.MINUTES);
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("studhub")
            .issuedAt(passe)
            .expiresAt(passe.plus(5, ChronoUnit.MINUTES))
            .subject("21001")
            .build();
        String tokenExpire = encoder(SECRET)
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();

        assertThatThrownBy(() -> decoder(SECRET).decode(tokenExpire))
            .isInstanceOf(JwtException.class);
    }
}

package com.studhub.backend.integration;

import java.sql.Connection;
import java.sql.DriverManager;

final class PostgresTestSupport {

    private PostgresTestSupport() {}

    static boolean estBaseTestDisponible() {
        String url = envOuDefaut("TEST_DB_URL", "jdbc:postgresql://localhost:5433/studhub_test");
        String user = envOuDefaut("TEST_DB_USER", "user");
        String pwd = envOuDefaut("TEST_DB_PASSWORD", "pwd");
        DriverManager.setLoginTimeout(2);
        try (Connection conn = DriverManager.getConnection(url, user, pwd)) {
            return conn.isValid(2);
        } catch (Exception e) {
            return false;
        }
    }

    private static String envOuDefaut(String cle, String defaut) {
        String val = System.getenv(cle);
        return (val != null && !val.isBlank()) ? val : defaut;
    }
}

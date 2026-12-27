package com.stockflow.security;

public final class RolePermissions {

    private RolePermissions() {
    }

    public static final String ADMIN = "hasRole('ADMIN')";

    public static final String MANAGER =
            "hasAnyRole('ADMIN', 'MANAGER')";

    public static final String STAFF =
            "hasAnyRole('ADMIN', 'MANAGER', 'STAFF')";

    public static final String VIEWER =
            "hasAnyRole('ADMIN', 'MANAGER', 'STAFF', 'VIEWER')";
}
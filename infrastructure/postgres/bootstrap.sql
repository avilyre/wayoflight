-- Run with psql as the database administrator. Passwords are set separately with \password.
\set ON_ERROR_STOP on

BEGIN;
CREATE ROLE wayoflight_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE wayoflight_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

GRANT wayoflight_migrator TO CURRENT_USER;
CREATE SCHEMA wayoflight AUTHORIZATION wayoflight_migrator;
REVOKE ALL ON SCHEMA wayoflight FROM PUBLIC;
GRANT USAGE ON SCHEMA wayoflight TO wayoflight_app;

SELECT format('ALTER ROLE %I IN DATABASE %I SET search_path TO wayoflight', role_name, current_database())
FROM (VALUES ('wayoflight_app'), ('wayoflight_migrator')) AS roles(role_name)
\gexec
COMMIT;

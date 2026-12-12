-- Local development uses the database owner. Hosted deployments use a restricted role.
DO $$
BEGIN
  IF current_schema() = 'wayoflight' AND current_user = 'wayoflight_migrator' THEN
    GRANT SELECT, INSERT ON wayoflight.users TO wayoflight_app;
    GRANT SELECT, INSERT, DELETE ON wayoflight.sessions TO wayoflight_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON wayoflight.auth_attempts TO wayoflight_app;
  END IF;
END
$$;

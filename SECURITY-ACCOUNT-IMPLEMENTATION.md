# AFA Store – Security & Account implementation

## Files changed
- `src/App.tsx` – adds `/admin/settings/security` route while preserving the Notifications route.
- `src/admin/components/Sidebar.tsx` – adds Notifications and Security & Account links under Store Settings.
- `src/admin/pages/GeneralInformation.tsx` – links its Store Settings section navigation to Notifications and Security & Account.

## Files added
- `src/admin/pages/SecurityAccount.tsx`
- `src/admin/pages/security-account.css`
- `supabase/migrations/202611190001_security_account.sql`

## Supabase setup
Run `supabase/migrations/202611190001_security_account.sql` in the project's Supabase SQL Editor. It creates the append-only security activity log table and private `admin-avatars` storage bucket with owner-scoped storage policies. The same trusted `app_metadata.role = 'admin'` claim used by the existing AFA admin policies is required.

## Supported functionality
- Loads the authenticated Supabase user and displays trusted app-metadata role, auth email, user metadata profile name/phone, and account creation date.
- Updates profile name/phone through Supabase Auth user metadata and uploads JPG/PNG/WebP profile photos (2 MB maximum) to the private `admin-avatars` bucket.
- Verifies the current password with Supabase password sign-in before updating it; new password checklist validates the requested five rules.
- Uses Supabase Auth TOTP MFA enrollment, QR/manual secret setup, challenge verification and unenrollment. 2FA is shown enabled only for a verified TOTP factor.
- Uses Supabase Auth `signOut({ scope: 'others' })` to revoke other sessions. The UI only displays the current browser session because this project does not have a trusted endpoint for enumerating individual remote sessions.
- Writes account changes made by this page to `security_activity_logs`. The table has no update/delete policy, so ordinary dashboard users cannot edit or delete audit rows.

## Not represented as working because the existing project does not provide the required secure backend
- Staff provisioning, role changes and granular permission editing: the existing project relies on the trusted JWT `app_metadata.role` claim and has no secure admin provisioning Edge Function. The page explains this rather than letting a browser elevate privileges or showing fake staff records.
- Recovery-code generation: not exposed by the current Supabase Auth TOTP integration in this project; the control explains this limitation.
- Individual remote-device session listing/revocation and precise device locations: not exposed by the existing client integration.
- Failed-login events: these are not available to the browser through the current Auth integration. The activity list contains only events actually recorded by this page.

## Validation
TSX syntax transpilation was run for the changed TypeScript files. A full application build, live Supabase migration test, MFA enrollment test, password-change test and storage/RLS test still need to be run in the connected project.

import { ApiKeysSection } from "./api-keys-section";
import { DangerZone } from "./danger-zone";
import { IdentitiesSection } from "./identities-section";
import { MfaSection } from "./mfa-section";
import { PasskeysSection } from "./passkeys-section";
import { PasswordSection } from "./password-section";
import { ProfileSection } from "./profile-section";
import { SectionGroup } from "./section";
import { SessionsSection } from "./sessions-section";
import { WebhooksSection } from "./webhooks-section";

/** Who you are, how you sign in, what else has access, and the way out: one surface each. */
export function AccountTab() {
  return (
    <div className="space-y-6">
      <SectionGroup>
        <ProfileSection />
      </SectionGroup>
      <SectionGroup>
        <PasswordSection />
        <MfaSection />
        <PasskeysSection />
        <IdentitiesSection />
      </SectionGroup>
      <SectionGroup>
        <SessionsSection />
        <ApiKeysSection />
        <WebhooksSection />
      </SectionGroup>
      <DangerZone />
    </div>
  );
}

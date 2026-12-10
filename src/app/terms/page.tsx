import type { Metadata } from "next";
import {
  Bot,
  FileText,
  HeartPulse,
  Mail,
  RefreshCw,
  Scale,
  ShieldAlert,
  UserX,
} from "lucide-react";
import { LegalPage } from "@/components/legal/legal-page";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The terms for using Gym Planner, including fitness and AI disclaimers.",
  alternates: { canonical: absoluteUrl("/terms") },
};

const CONTACT = "webdev1470@gmail.com";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These terms apply when you use Gym Planner, whether as a guest or
          with an account. By using Gym Planner, you agree to them.
        </p>
      }
      sections={[
        {
          id: "service",
          title: "The service",
          icon: FileText,
          body: (
            <p>
              Gym Planner helps you plan workouts, log training, plan meals,
              manage your gym equipment, set reminders, and chat with an AI
              gym buddy. Some features, such as account sync, server reminders,
              and AI features, need an internet connection and may not always
              be available.
            </p>
          ),
        },
        {
          id: "fitness",
          title: "Fitness and health disclaimer",
          icon: HeartPulse,
          body: (
            <p>
              Gym Planner is a planning and tracking tool. It is not medical
              advice and does not replace a doctor, physiotherapist, or
              qualified trainer. Talk to a doctor before starting a new
              exercise or diet program, especially if you have an injury, a
              health condition, or are pregnant. Stop exercising and seek
              medical help if you feel pain, dizziness, or other warning
              signs. You train at your own risk.
            </p>
          ),
        },
        {
          id: "ai",
          title: "AI-generated content",
          icon: Bot,
          body: (
            <p>
              The AI gym buddy and photo identification use an AI model. AI
              replies and equipment identifications can be wrong, incomplete,
              or unsuitable for you. Check them with your own judgment, and
              don&apos;t rely on them for medical, nutrition, or safety
              decisions. Don&apos;t share sensitive personal information in
              chat that you don&apos;t want processed by an AI provider.
            </p>
          ),
        },
        {
          id: "acceptable-use",
          title: "Acceptable use",
          icon: ShieldAlert,
          body: (
            <>
              <p>When using Gym Planner, you agree not to:</p>
              <ul>
                <li>use it for anything illegal or harmful;</li>
                <li>
                  try to access other people&apos;s accounts or data, or break
                  or get around security;
                </li>
                <li>
                  overload, disrupt, or abuse the service, including sending
                  automated or excessive requests to the AI features;
                </li>
                <li>upload content you don&apos;t have the right to use.</li>
              </ul>
            </>
          ),
        },
        {
          id: "accounts",
          title: "Your account",
          icon: Scale,
          body: (
            <p>
              You&apos;re responsible for keeping access to your account
              secure. Data you create as a guest is stored on your device, and
              you&apos;re responsible for keeping it, for example by signing in
              to sync it.
            </p>
          ),
        },
        {
          id: "as-is",
          title: "Service provided as is",
          icon: ShieldAlert,
          body: (
            <p>
              Gym Planner is provided &quot;as is&quot; and &quot;as
              available&quot;, without warranties of any kind, to the extent
              allowed by law. We don&apos;t promise that it will always be
              available, accurate, or error-free, or that reminders will always
              arrive on time. To the extent allowed by law, we are not liable
              for any injury, loss, or damage arising from your use of Gym
              Planner.
            </p>
          ),
        },
        {
          id: "termination",
          title: "Termination",
          icon: UserX,
          body: (
            <p>
              You can stop using Gym Planner at any time and ask us to delete
              your account. We may suspend or end access if you break these
              terms or misuse the service. We may also change or discontinue
              features.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to these terms",
          icon: RefreshCw,
          body: (
            <p>
              We may update these terms. When we do, we&apos;ll change the
              effective date at the top of this page. If you keep using Gym
              Planner after a change, you accept the updated terms.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact",
          icon: Mail,
          body: (
            <p>
              Questions about these terms? Email{" "}
              <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. See also our{" "}
              <a href="/privacy">Privacy Policy</a>.
            </p>
          ),
        },
      ]}
    />
  );
}

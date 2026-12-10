import type { Metadata } from "next";
import {
  Bell,
  Bot,
  Camera,
  Database,
  Globe,
  HardDrive,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { LegalPage } from "@/components/legal/legal-page";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Gym Planner handles your account, training data, equipment photos, AI chat, and reminders.",
  alternates: { canonical: absoluteUrl("/privacy") },
};

const CONTACT = "webdev1470@gmail.com";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what information Gym Planner uses, where it is
          stored, and the choices you have. Gym Planner works without an
          account. You can use it as a guest, and your data stays on your
          device until you choose to sign in.
        </p>
      }
      sections={[
        {
          id: "on-device",
          title: "Guest mode: data on your device",
          icon: HardDrive,
          body: (
            <>
              <p>
                When you use Gym Planner without signing in, your profile,
                onboarding answers, workout plan, workout logs, diet plan,
                check-ins, gym and equipment list, equipment photos, reminder
                settings, and AI chat history are saved in your browser&apos;s
                storage on your device. We don&apos;t receive this data just
                because you use the app as a guest.
              </p>
              <p>
                You can remove it by clearing this site&apos;s data in your
                browser settings. If you uninstall the app or clear browser
                data, guest data is lost.
              </p>
            </>
          ),
        },
        {
          id: "account",
          title: "Your account",
          icon: UserRound,
          body: (
            <>
              <p>
                You can create an account with an email address and password,
                or sign in with Google. Sign-in is handled by our
                authentication provider. If you use Google, we receive basic
                account details from Google, such as your email address and
                name. We never see your Google password.
              </p>
            </>
          ),
        },
        {
          id: "synced-data",
          title: "Information stored when you sign in",
          icon: Database,
          body: (
            <>
              <p>
                When you sign in, the data you created as a guest is copied to
                your account so it can sync across devices. This can include:
              </p>
              <ul>
                <li>
                  <strong>Profile and onboarding answers:</strong> display
                  name, preferred name, time zone, experience level, goal,
                  training days per week, session length, preferred training
                  times, training location, units, travel time, country, and
                  any injuries or limitations you mention.
                </li>
                <li>
                  <strong>Body metrics:</strong> height, weight, age, and sex,
                  if you choose to add them.
                </li>
                <li>
                  <strong>Trainer preferences:</strong> your trainer&apos;s
                  name, why you&apos;re training, coaching style, and notes.
                </li>
                <li>
                  <strong>Workout plans and logs:</strong> your plan, scheduled
                  sessions, completed workouts and sets, diet plan, check-ins,
                  streaks, and trophies.
                </li>
                <li>
                  <strong>Gyms and equipment:</strong> your gym list, equipment
                  list, and equipment photos you save.
                </li>
              </ul>
              <p>
                This information is stored with our database and hosting
                providers, and it is protected so that only your account can
                access it.
              </p>
            </>
          ),
        },
        {
          id: "ai",
          title: "AI gym buddy and photo identification",
          icon: Bot,
          body: (
            <>
              <p>
                When you chat with the AI gym buddy, your recent chat messages
                and relevant training context (such as your profile, plan,
                logs, equipment, and check-ins) are sent through our server to
                an AI model provider so it can write a reply. Your chat
                history is kept on your device.
              </p>
              <p>
                When you use photo identification for equipment, the photo is
                sent through our server to an AI model provider to identify the
                equipment. We don&apos;t keep a separate copy of photos sent
                for identification. A photo is only stored online if you save
                it to your equipment and sync it to your account.
              </p>
            </>
          ),
        },
        {
          id: "photos",
          title: "Equipment photos",
          icon: Camera,
          body: (
            <p>
              Photos you add to your equipment are kept on your device. If you
              sign in, they can be uploaded to private storage linked to your
              account. This storage is not public.
            </p>
          ),
        },
        {
          id: "notifications",
          title: "Notifications and reminders",
          icon: Bell,
          body: (
            <p>
              If you turn on reminders, your browser creates a push
              subscription. When you&apos;re signed in, we store that
              subscription, your reminder times, your time zone, and your
              notification preferences so reminders can be sent at the right
              time. Reminders can also be scheduled on your device. You can
              turn notifications off at any time in your browser or device
              settings.
            </p>
          ),
        },
        {
          id: "sync",
          title: "Syncing",
          icon: RefreshCw,
          body: (
            <p>
              Signing in is optional. If you sign in, your data is synced
              between your devices through our database provider. If you stay
              a guest, it stays on your device.
            </p>
          ),
        },
        {
          id: "third-parties",
          title: "Other services the app loads",
          icon: Globe,
          body: (
            <p>
              Some images, such as profile avatars and background photos, are
              loaded from outside image services. Like any website visit, these
              services receive your IP address and browser information when the
              image loads. We don&apos;t use advertising or analytics trackers.
            </p>
          ),
        },
        {
          id: "sharing",
          title: "We don&apos;t sell your data",
          icon: ShieldCheck,
          body: (
            <p>
              We don&apos;t sell your personal information, and we don&apos;t
              share it for advertising. We only use service providers that help
              run Gym Planner, such as our hosting, database, authentication,
              and AI model providers, and they process data to provide those
              services.
            </p>
          ),
        },
        {
          id: "deletion",
          title: "Deleting your data",
          icon: Trash2,
          body: (
            <p>
              You can delete data stored on your device by clearing this
              site&apos;s data in your browser. To delete your account and the
              data stored online, email us at{" "}
              <a href={`mailto:${CONTACT}`}>{CONTACT}</a> from the email
              address on your account, and we&apos;ll delete it.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact and changes",
          icon: Mail,
          body: (
            <p>
              Questions about privacy? Email{" "}
              <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. If we change this
              policy, we&apos;ll update the effective date at the top of this
              page.
            </p>
          ),
        },
      ]}
    />
  );
}

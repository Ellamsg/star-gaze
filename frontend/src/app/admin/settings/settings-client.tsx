"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { useAdmin, type Toast } from "@/components/admin/store";
import { Icon } from "@/components/admin/icons";
import {
  Button,
  Card,
  Field,
  PageHeader,
  Segmented,
  Textarea,
  TextInput,
  Toggle,
  cn,
} from "@/components/admin/ui";
import { useAuth, useChangePassword, useLogoutAll } from "@/hooks/use-auth";
import {
  useStudioSettings,
  useUpdateStudioSettings,
} from "@/hooks/use-studio";
import type { ChangePasswordFormValues } from "@/types/auth";
import type {
  StudioSettings,
  UpdateStudioSettingsPayload,
} from "@/types/studio";

type Tab = "profile" | "password" | "notifications";

const passwordRules = [
  { id: "length", label: "At least 12 characters", test: (value: string) => value.length >= 12 },
  { id: "upper", label: "One uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { id: "lower", label: "One lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { id: "number", label: "One number", test: (value: string) => /\d/.test(value) },
  { id: "symbol", label: "One symbol", test: (value: string) => /[^A-Za-z0-9]/.test(value) },
];

export default function SettingsPage() {
  const { notify } = useAdmin();
  const { data: admin } = useAuth();
  const [tab, setTab] = useState<Tab>("profile");

  const ownerRole =
    admin?.role === "OWNER"
      ? "Owner"
      : admin?.role === "MANAGER"
        ? "Manager"
        : admin?.role === "TECH"
          ? "Technician"
          : "Owner";

  return (
    <div>
      <PageHeader
        eyebrow="Your studio"
        title="Settings"
        accent="& access"
        description="Studio details, your password, and the notifications worth waking up for."
      />

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "profile", label: "Profile" },
          { value: "password", label: "Password" },
          { value: "notifications", label: "Notifications" },
        ]}
        className="mb-5"
      />

      {tab === "profile" ? (
        <ProfilePanel
          ownerName={admin?.name ?? "Owner"}
          ownerRole={ownerRole}
        />
      ) : null}

      {tab === "password" ? <PasswordPanel notify={notify} /> : null}

      {tab === "notifications" ? (
        <NotificationsPanel email={admin?.email} />
      ) : null}
    </div>
  );
}

function toPayload(settings: StudioSettings): UpdateStudioSettingsPayload {
  return {
    name: settings.name,
    suffix: settings.suffix,
    tagline: settings.tagline,
    address: settings.address,
    city: settings.city,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    email: settings.email,
    instagram: settings.instagram,
  };
}

function ProfilePanel({
  ownerName,
  ownerRole,
}: {
  ownerName: string;
  ownerRole: string;
}) {
  const { data, isPending, error, refetch } = useStudioSettings();

  if (isPending) {
    return (
      <Card className="p-5 text-[13px] text-muted">
        Loading studio details…
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-5">
        <p className="text-[13px] text-rose-200">
          {error instanceof Error
            ? error.message
            : "Could not load the studio details."}
        </p>
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => void refetch()}
        >
          Try again
        </Button>
      </Card>
    );
  }

  return (
    <ProfileForm
      key={data.updatedAt}
      initial={data}
      ownerName={ownerName}
      ownerRole={ownerRole}
    />
  );
}

function ProfileForm({
  initial,
  ownerName,
  ownerRole,
}: {
  initial: StudioSettings;
  ownerName: string;
  ownerRole: string;
}) {
  const { notify } = useAdmin();
  const update = useUpdateStudioSettings();
  const [form, setForm] = useState<UpdateStudioSettingsPayload>(() =>
    toPayload(initial)
  );
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<UpdateStudioSettingsPayload>) =>
    setForm((current) => ({ ...current, ...patch }));

  const save = async () => {
    if (!form.name.trim()) {
      setError("Studio name is required.");
      return;
    }

    if (
      form.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      setError("Enter a valid email address.");
      return;
    }

    setError(null);

    try {
      await update.mutateAsync({ ...form, name: form.name.trim() });
      notify("Studio details saved. The booking page now uses them.", "success");
    } catch (mutationError) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "Could not save the studio details."
      );
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink/15 text-pink">
            <Icon name="sparkle" size={19} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-cream">{ownerName}</p>
            <p className="text-[12px] text-muted">{ownerRole} · signed in</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <Field label="Studio name">
            <TextInput
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
              maxLength={120}
            />
          </Field>

          <Field
            label="Short description"
            hint="Shown under the studio name, e.g. “Nails and lashes studio”."
          >
            <TextInput
              value={form.suffix ?? ""}
              onChange={(event) => set({ suffix: event.target.value })}
              maxLength={160}
            />
          </Field>

          <Field
            label="Tagline"
            hint="The one-line description used on the home page."
          >
            <Textarea
              value={form.tagline ?? ""}
              onChange={(event) => set({ tagline: event.target.value })}
              rows={2}
            />
          </Field>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Phone">
              <TextInput
                type="tel"
                inputMode="tel"
                value={form.phone ?? ""}
                onChange={(event) => set({ phone: event.target.value })}
                maxLength={40}
              />
            </Field>
            <Field label="WhatsApp number" hint="Used for a wa.me chat link.">
              <TextInput
                type="tel"
                inputMode="tel"
                value={form.whatsapp ?? ""}
                onChange={(event) => set({ whatsapp: event.target.value })}
                maxLength={40}
              />
            </Field>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Email">
              <TextInput
                type="email"
                inputMode="email"
                value={form.email ?? ""}
                onChange={(event) => set({ email: event.target.value })}
                maxLength={320}
              />
            </Field>
            <Field
              label="Instagram"
              hint="A full URL or just @yourhandle."
            >
              <TextInput
                value={form.instagram ?? ""}
                onChange={(event) => set({ instagram: event.target.value })}
                maxLength={240}
                placeholder="@stargaze"
              />
            </Field>
          </div>

          <Field label="Address">
            <TextInput
              value={form.address ?? ""}
              onChange={(event) => set({ address: event.target.value })}
              maxLength={240}
            />
          </Field>

          <Field label="City">
            <TextInput
              value={form.city ?? ""}
              onChange={(event) => set({ city: event.target.value })}
              maxLength={120}
            />
          </Field>
        </div>

        {error ? (
          <p className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200">
            {error}
          </p>
        ) : null}

        <Button
          className="mt-5 w-full sm:w-auto"
          loading={update.isPending}
          onClick={() => void save()}
        >
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
      </Card>

      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-cream">
          Where this appears
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          These details are saved in the database and used by the public site:
          the header, footer, home page and booking confirmation. Phone, email,
          WhatsApp and Instagram become tappable links.
        </p>
      </Card>
    </div>
  );
}

function NotificationsPanel({ email }: { email?: string }) {
  const { state, updateNotifications } = useAdmin();

  return (
    <Card className="p-5">
      <h2 className="text-[15px] font-semibold text-cream">Notifications</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-muted">
        Sent to {email ?? "the owner"}. Nothing here is noisy — pick what you’d actually act on.
      </p>

      <div className="mt-2 divide-y divide-hairline/60">
        <Toggle
          checked={state.notifications.newBookingEmail}
          onChange={(value) => updateNotifications({ newBookingEmail: value })}
          label="New booking"
          description="Email when a client books or reschedules."
        />
        <Toggle
          checked={state.notifications.reminderSms}
          onChange={(value) => updateNotifications({ reminderSms: value })}
          label="Client reminders"
          description="Text the client 24 hours before their slot."
        />
        <Toggle
          checked={state.notifications.refundAlerts}
          onChange={(value) => updateNotifications({ refundAlerts: value })}
          label="Refund requests"
          description="Ping when someone asks for money back."
        />
        <Toggle
          checked={state.notifications.dailySummary}
          onChange={(value) => updateNotifications({ dailySummary: value })}
          label="Daily summary"
          description="One 8pm email: takings, bookings, no-shows."
        />
      </div>
    </Card>
  );
}

function PasswordPanel({ notify }: { notify: (message: string, tone?: Toast["tone"]) => void }) {
  const { data: admin } = useAuth();
  const changePassword = useChangePassword();
  const logoutAll = useLogoutAll();
  const [reveal, setReveal] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    control,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const next = useWatch({ control, name: "newPassword" }) ?? "";
  const confirm = useWatch({ control, name: "confirmPassword" }) ?? "";
  const passed = passwordRules.filter((rule) => rule.test(next)).length;
  const serverError =
    changePassword.error instanceof Error ? changePassword.error.message : null;

  const submit = async (values: ChangePasswordFormValues) => {
    try {
      await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      reset();
      notify("Password updated. Other sessions were signed out.", "success");
    } catch {
      // The server error is rendered below the fields.
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-cream">Change password</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Signed in as {admin?.email ?? "the owner"}. Use the password you sign
          in with, then pick something you haven’t used elsewhere.
        </p>

        <form
          className="mt-4 space-y-3.5"
          aria-busy={changePassword.isPending}
          onSubmit={handleSubmit(submit)}
        >
          <Field
            label="Current password"
            htmlFor="current-password"
            error={errors.currentPassword?.message}
          >
            <TextInput
              id="current-password"
              type={reveal ? "text" : "password"}
              autoComplete="current-password"
              {...register("currentPassword", {
                required: "Enter your current password.",
                maxLength: { value: 128, message: "At most 128 characters." },
              })}
            />
          </Field>

          <Field
            label="New password"
            htmlFor="new-password"
            error={errors.newPassword?.message}
          >
            <div className="relative">
              <TextInput
                id="new-password"
                type={reveal ? "text" : "password"}
                autoComplete="new-password"
                className="pr-12"
                {...register("newPassword", {
                  required: "Enter a new password.",
                  maxLength: { value: 128, message: "At most 128 characters." },
                  validate: (value) =>
                    passwordRules.every((rule) => rule.test(value)) ||
                    "The new password doesn’t meet all the rules yet.",
                })}
              />
              <button
                type="button"
                onClick={() => setReveal((value) => !value)}
                aria-label={reveal ? "Hide passwords" : "Show passwords"}
                className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-white/5 hover:text-cream"
              >
                <Icon name={reveal ? "eyeOff" : "eye"} size={16} />
              </button>
            </div>
          </Field>

          <Field
            label="Confirm new password"
            htmlFor="confirm-password"
            error={
              errors.confirmPassword?.message ??
              (confirm.length > 0 && confirm !== next
                ? "Passwords don’t match yet."
                : undefined)
            }
          >
            <TextInput
              id="confirm-password"
              type={reveal ? "text" : "password"}
              autoComplete="new-password"
              {...register("confirmPassword", {
                required: "Confirm the new password.",
                validate: (value) =>
                  value === getValues("newPassword") || "Passwords don’t match.",
              })}
            />
          </Field>

          <div className="mt-4">
            <div className="flex gap-1.5">
              {passwordRules.map((rule, index) => (
                <span
                  key={rule.id}
                  className={cn(
                    "h-1 flex-1 rounded-full transition",
                    index < passed ? "bg-pink" : "bg-white/10"
                  )}
                />
              ))}
            </div>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {passwordRules.map((rule) => {
                const ok = rule.test(next);
                return (
                  <li
                    key={rule.id}
                    className={cn(
                      "flex items-center gap-2 text-[12px]",
                      ok ? "text-emerald-300" : "text-muted"
                    )}
                  >
                    <Icon name={ok ? "check" : "close"} size={13} />
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          </div>

          {serverError ? (
            <p className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200">
              {serverError}
            </p>
          ) : null}

          <Button
            type="submit"
            className="mt-5 w-full sm:w-auto"
            icon="lock"
            loading={changePassword.isPending}
          >
            {changePassword.isPending ? "Updating…" : "Update password"}
          </Button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-cream">Sessions</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Signed in as {admin?.email ?? "the owner"}. Seen something odd? Sign
          out every device — including this one.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          icon="logout"
          loading={logoutAll.isPending}
          onClick={() => logoutAll.mutate()}
        >
          {logoutAll.isPending ? "Signing out…" : "Sign out everywhere"}
        </Button>
      </Card>
    </div>
  );
}

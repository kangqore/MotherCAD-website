// Site-wide facts in one place. Change them here, not in components.
export const brand = {
  name: "MotherCAD",
  url: "https://mothercad.com",
  // Where "Contact", "Contact sales", "Buy" and early-access requests go.
  email: "support@mothercad.com",
  // Installer links. Leave empty while MotherCAD is in early access: buttons then ask for access by email.
  downloads: { windows: "", mac: "" },
  // Social profiles. Only the ones filled in are shown in the footer.
  social: { youtube: "", facebook: "", linkedin: "", instagram: "" },
};

// Installers are handed out by the "download" Edge Function to signed-in members.
export const hasDownloads = true;

/** mailto: link with a subject line, e.g. mail("MotherCAD Pro licence"). */
export const mail = (subject: string) => `mailto:${brand.email}?subject=${encodeURIComponent(subject)}`;

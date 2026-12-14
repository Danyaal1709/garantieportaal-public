import React from "react";

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

const filenameFromUrl = (url: string): string => {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] ?? url;
    return decodeURIComponent(last);
  } catch {
    const parts = url.split("/");
    return parts[parts.length - 1] || url;
  }
};

interface Props {
  text: string;
  className?: string;
}

/**
 * Rendert update tekst en vervangt URLs door klikbare links die alleen
 * de bestandsnaam tonen i.p.v. de volledige opslag-URL.
 */
export const UpdateText: React.FC<Props> = ({ text, className }) => {
  const parts = text.split(URL_REGEX);
  return (
    <p className={className}>
      {parts.map((part, i) => {
        if (URL_REGEX.test(part)) {
          // reset regex state (g flag)
          URL_REGEX.lastIndex = 0;
          return (
            <a
              key={i}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline-offset-4 hover:underline break-all"
            >
              {filenameFromUrl(part)}
            </a>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </p>
  );
};

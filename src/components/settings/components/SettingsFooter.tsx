import React, { useCallback } from "react";
import { RefreshMorphIcon } from "../../common/RefreshMorphIcon";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTranslation } from "../../../i18n/LanguageContext";
import type { UpdateInfo } from "../../modals/UpdateModal";
import { SettingsUpdateAction } from "./SettingsUpdateAction";

/**
 * Vector GitHub icon for the repository link.
 */
const GithubIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={`${className || ""} block`}
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

/**
 * Vector Telegram icon for the community channel link.
 */
const TelegramIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 19,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={`${className || ""} block`}
  >
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

/**
 * Vector Reddit icon for the subreddit link.
 */
const RedditIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 19,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={`${className || ""} block`}
  >
    <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
  </svg>
);

interface SettingsFooterProps {
  isCapsule: boolean;
  appVersion: string;
  isLoadingVersionInfo: boolean;
  isCheckingUpdate: boolean;
  updateStatus: string | null;
  foundUpdate: UpdateInfo | null;
  onShowVersionInfo: () => void;
  onCheckForUpdates: () => void;
  onShowUpdate?: (update: UpdateInfo) => void;
}

/**
 * Unified bottom settings footer for "Capsule" and "Classic / Modern" styles.
 */
export const SettingsFooter = React.memo(function SettingsFooter({
  isCapsule,
  appVersion,
  isLoadingVersionInfo,
  isCheckingUpdate,
  updateStatus,
  foundUpdate,
  onShowVersionInfo,
  onCheckForUpdates,
  onShowUpdate,
}: SettingsFooterProps) {
  const { dict } = useTranslation();

  const handleShowFoundUpdate = useCallback(() => {
    if (foundUpdate && onShowUpdate) {
      onShowUpdate(foundUpdate);
    }
  }, [foundUpdate, onShowUpdate]);

  const brandNode = (
    <span className="settings-footer__title">
      L<span className="settings-footer__title-hyphen">-</span>mpv Enhanced
    </span>
  );

  const socialButtonsNode = (
    <>
      <button
        type="button"
        onClick={() => openUrl("https://github.com/vamsihyperion/L-MPV-Enhanced")}
        className="settings-footer__icon-btn"
        title="L-MPV Enhanced on GitHub (based on Menely/L-MPV)"
        aria-label="L-MPV Enhanced on GitHub"
      >
        <GithubIcon size={19} />
      </button>
      <button
        type="button"
        onClick={() => openUrl("https://t.me/vaathimpv")}
        className="settings-footer__icon-btn"
        title="L-MPV Enhanced on Telegram"
        aria-label="L-MPV Enhanced on Telegram"
      >
        <TelegramIcon size={19} />
      </button>
      <button
        type="button"
        onClick={() => openUrl("https://www.reddit.com/r/LMPVEnhanced/")}
        className="settings-footer__icon-btn"
        title="r/LMPVEnhanced on Reddit"
        aria-label="r/LMPVEnhanced on Reddit"
      >
        <RedditIcon size={19} />
      </button>
    </>
  );

  const versionButtonNode = (
    <button
      type="button"
      onClick={onShowVersionInfo}
      disabled={isLoadingVersionInfo || isCheckingUpdate}
      className="settings-card-btn--version"
    >
      {isLoadingVersionInfo ? (
        <RefreshMorphIcon size={16} spinning />
      ) : (
        <>
          <span className="settings-card-btn__label">
            {dict.settings.integration.versionLabel}
          </span>
          <span className="settings-card-btn__dot" aria-hidden="true" />
          <span className="settings-card-btn__val">v{appVersion}</span>
        </>
      )}
    </button>
  );

  const updateActionNode = (
    <SettingsUpdateAction
      checking={isCheckingUpdate || isLoadingVersionInfo}
      status={updateStatus}
      hasUpdate={foundUpdate?.has_update === true}
      onCheck={onCheckForUpdates}
      onShowUpdate={
        foundUpdate && onShowUpdate ? handleShowFoundUpdate : undefined
      }
      isCapsule={isCapsule}
    />
  );

  const editionNode = (
    <span className="settings-footer__edition">
      {dict.settings.integration.portableEdition}
    </span>
  );

  if (isCapsule) {
    return (
      <div className="settings-capsule-footer">
        <div className="settings-card settings-card--footer-brand">
          {brandNode}
        </div>

        <div className="settings-card settings-card--footer-socials">
          {socialButtonsNode}
        </div>

        <div className="settings-card settings-card--footer-version">
          {versionButtonNode}
          <span className="settings-footer__divider" aria-hidden="true" />
          {updateActionNode}
        </div>

        <div className="settings-card settings-card--footer-edition">
          {editionNode}
        </div>
      </div>
    );
  }

  return (
    <div className="settings-footer">
      <div className="settings-footer__left">
        {brandNode}
        <span className="settings-footer__divider" aria-hidden="true" />
        <div className="settings-footer__icons">{socialButtonsNode}</div>
        <span className="settings-footer__divider" aria-hidden="true" />
        <div className="settings-footer__version-group">
          {versionButtonNode}
          {updateActionNode}
        </div>
      </div>
      {editionNode}
    </div>
  );
});

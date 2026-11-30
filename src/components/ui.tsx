import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { errorMessage, readLocalFile, SAVE_FILE_NAME, type LoadedFile } from '../lib/files.ts';
import { checkSteamId } from '../lib/steamid.ts';

export function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border-2 border-edge bg-panel p-4 shadow-lg shadow-black/30 sm:p-5 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-bold tracking-wide text-gold">{title}</h2>}
      {children}
    </section>
  );
}

const BUTTON_STYLES = {
  primary: 'border-gold-deep bg-gold text-night hover:bg-[#ffd36b]',
  secondary: 'border-edge bg-panel-2 text-ink hover:border-muted',
  danger: 'border-lava/70 bg-lava/10 text-lava hover:bg-lava/20',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_STYLES }) {
  return (
    <button
      type="button"
      className={`rounded-md border-2 px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

const NOTICE_STYLES = {
  error: 'border-lava/60 bg-lava/10',
  warning: 'border-gold/60 bg-gold/10',
  success: 'border-grass/60 bg-grass/10',
  info: 'border-sky/50 bg-sky/10',
};

export function Notice({ tone, children }: { tone: keyof typeof NOTICE_STYLES; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border p-3 text-sm ${NOTICE_STYLES[tone]}`}>
      {children}
    </div>
  );
}

export function FileDrop({ file, onFile }: { file: LoadedFile | null; onFile: (file: LoadedFile) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  async function accept(picked: File | undefined) {
    if (!picked) return;
    try {
      const loaded = await readLocalFile(picked);
      setError('');
      onFile(loaded);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void accept(e.dataTransfer.files[0]);
        }}
        className={`w-full rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? 'border-gold bg-gold/10' : 'border-edge bg-night/50 hover:border-muted'
        }`}
      >
        {file ? (
          <>
            <span className="block font-mono text-sm break-all text-grass">{file.name}</span>
            <span className="mt-1 block text-xs text-muted">
              {file.bytes.length.toLocaleString()} bytes · click or drop to replace
            </span>
          </>
        ) : (
          <>
            <span className="block font-semibold">
              Drop <span className="font-mono text-gold">{SAVE_FILE_NAME}</span> here
            </span>
            <span className="mt-1 block text-xs text-muted">or click to choose a file · it never leaves your device</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".dat"
        className="hidden"
        aria-label={`Choose ${SAVE_FILE_NAME}`}
        onChange={(e) => {
          void accept(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function SteamIdHelp() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-block" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Where to find your SteamID64 and save file"
        onClick={() => setOpen((v) => !v)}
        className="h-5 w-5 rounded-full border border-muted text-xs font-bold text-muted hover:border-gold hover:text-gold"
      >
        ?
      </button>
      {open && (
        <div
          id={id}
          role="note"
          className="absolute top-7 left-1/2 z-20 w-72 -translate-x-1/2 space-y-2 rounded-md border-2 border-edge bg-panel-2 p-3 text-left text-xs font-normal text-ink shadow-xl sm:w-96"
        >
          <p>
            <b className="text-gold">SteamID64:</b> in Steam, open your account menu → <i>Account details</i>. The
            17-digit Steam ID is shown under your account name.
          </p>
          <p>
            <b className="text-gold">Default save path:</b>
            <code className="mt-1 block font-mono break-all text-sky">
              %UserProfile%\Documents\My Games\Terraria\achievements-steam.dat
            </code>
          </p>
          <p>
            <b className="text-gold">With Steam Cloud</b> the file may be here instead:
            <code className="mt-1 block font-mono break-all text-sky">
              Steam\userdata\&lt;number&gt;\105600\remote\
            </code>
            <span className="mt-1 block">
              That folder number is your account ID: SteamID64 = 76561197960265728 + number.
            </span>
          </p>
        </div>
      )}
    </span>
  );
}

export function SteamIdInput({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const check = value.trim() === '' ? null : checkSteamId(value);
  const error = check && !check.ok ? check.error : '';
  const warning = check?.ok ? check.warning : '';

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <SteamIdHelp />
      </div>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        placeholder="7656119XXXXXXXXXX"
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-message`}
        className={`w-full rounded-md border-2 bg-night px-3 py-2 font-mono tracking-wider disabled:opacity-50 ${
          error ? 'border-lava' : 'border-edge'
        }`}
      />
      <p id={`${id}-message`} className={`mt-1 min-h-4 text-xs ${error ? 'text-lava' : 'text-gold'}`}>
        {error || warning}
      </p>
    </div>
  );
}

export function SafetyReminder() {
  return (
    <Notice tone="warning">
      <p>
        <b>Before replacing your save:</b> close Terraria and keep a backup copy of the original file. If your change
        gets overwritten, temporarily turn off Steam Cloud sync, using either option:
      </p>
      <ul className="mt-1 list-disc pl-5">
        <li>
          Steam → Settings → Cloud → turn off <b>Enable Steam Cloud</b>.
        </li>
        <li>
          In your Library, right-click Terraria → Properties → General → turn off <b>Steam Cloud</b>.
        </li>
      </ul>
    </Notice>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [status, setStatus] = useState('');
  useEffect(() => setStatus(''), [text]);
  return (
    <Button
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => setStatus('Copied ✓'),
          () => setStatus('Copy blocked — select the text'),
        );
      }}
    >
      {status || label}
    </Button>
  );
}

export function ConfirmDialog({
  title,
  confirmLabel,
  children,
  onConfirm,
  onCancel,
}: {
  title: string;
  confirmLabel: string;
  children: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border-2 border-edge bg-panel p-5 text-ink backdrop:bg-black/70"
    >
      <h3 className="text-lg font-bold text-gold">{title}</h3>
      <div className="mt-2 text-sm text-muted">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}

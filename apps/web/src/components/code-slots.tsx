import { InputOTPGroup, InputOTPSlot } from "@tessera/ui/components/input-otp";

/** Codes are read off another screen, so they are split in groups of four, as a phone number is. */
const GROUP = 4;

/**
 * The slots of an `InputOTP`. They share the width of the card, so a code of any
 * length fits a phone; the `InputOTP` needs `containerClassName="gap-2"`.
 */
export function CodeSlots({ length }: { length: number }) {
  return Array.from({ length: Math.ceil(length / GROUP) }, (_, group) => (
    <InputOTPGroup className="min-w-0 flex-1" key={group}>
      {Array.from(
        { length: Math.min(GROUP, length - group * GROUP) },
        (_slot, index) => (
          <InputOTPSlot
            className="h-12 w-auto min-w-0 flex-1 font-mono text-base"
            index={group * GROUP + index}
            key={index}
          />
        )
      )}
    </InputOTPGroup>
  ));
}

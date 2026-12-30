import { createContext, useContext } from "react";

/** Opens the help panel, optionally looking up a word. */
export const HelpContext = createContext<{ openHelp: (word?: string) => void }>({ openHelp: () => undefined });
export const useHelp = () => useContext(HelpContext);

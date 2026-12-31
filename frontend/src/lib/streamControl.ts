import { createContext, useContext } from "react";

/**
 * Lets menus outside App (the app launcher's recent conversations) cancel an in-flight
 * answer before switching the transcript.
 */
export const StreamStopContext = createContext<(() => void) | null>(null);

export const useStreamStop = () => useContext(StreamStopContext);

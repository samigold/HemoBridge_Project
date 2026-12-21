import EventEmitter from "events";

type Listener = (payload: any) => void | Promise<void>;

const emitter = new EventEmitter();

const eventBus = {
    // Nothing awaits an event listener, so a rejection inside one would be an
    // unhandled rejection and take the whole process down. Log it instead.
    on(event: string, listener: Listener) {
        emitter.on(event, async (payload) => {
            try {
                await listener(payload);
            } catch (error) {
                console.error(`Error handling event "${event}":`, error);
            }
        });
    },

    emit(event: string, payload: unknown) {
        return emitter.emit(event, payload);
    }
};

export default eventBus;

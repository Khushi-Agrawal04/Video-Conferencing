export const generateMeetingCode = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz";
    const getRandomString = (length) => {
        let result = "";
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    };
    return `${getRandomString(3)}-${getRandomString(4)}-${getRandomString(3)}`;
};


import Image from "next/image";
import { CommunityMedia } from "@courselit/common-models";

export const renderMediaPreview = (
    media: CommunityMedia,
    options?: {
        renderActualFile?: boolean;
    },
) => {
    if (!media) return null;

    switch (media.type) {
        case "image":
            if (media.media) {
                const src =
                    options && options.renderActualFile
                        ? media.media.file || media.media.thumbnail
                        : media.media.thumbnail || media.media.file;
                if (!src) return null;
                return (
                    <Image
                        src={src}
                        alt="Post media"
                        className="w-48 h-48 object-cover rounded-md"
                        width={96}
                        height={96}
                    />
                );
            } else {
                return null;
            }
        case "gif":
            return (
                <img
                    src={media.url}
                    alt="GIF"
                    className="w-48 h-48 object-cover rounded-md"
                />
            );
        case "video":
            if (media.media) {
                return (
                    <video
                        src={media.media.file}
                        poster={media.media.thumbnail}
                        className="h-48 aspect-video object-cover rounded-md"
                        controls
                        controlsList="nodownload" // eslint-disable-line react/no-unknown-property
                        onContextMenu={(e) => e.preventDefault()}
                    >
                        Your browser does not support the video tag.
                    </video>
                );
            } else {
                return null;
            }
        case "youtube":
            if (!media.url) return null;
            if (options && options.renderActualFile) {
                return (
                    <iframe
                        width="100%"
                        height="100%"
                        src={media.url}
                        title="YouTube video player"
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    ></iframe>
                );
            }
            return (
                <div className="relative w-full aspect-video">
                    <img
                        src={`https://img.youtube.com/vi/${media.url.split("/").pop()}/hqdefault.jpg`}
                        alt="YouTube thumbnail"
                        className="w-full h-full object-cover rounded-md"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 68 48"
                            width="68"
                            height="48"
                        >
                            <path
                                className="ytp-large-play-button-bg"
                                fill="#f00"
                                d="M.66,37.2C1.15,38.8,2.4,40,4,40.5c3.5,1,17,1,30,1s26.5,0,30-1c1.6-.5,2.85-1.7,3.34-3.3.9-3.5,1-11.5,1-15.5s-.1-12-1-15.5C62.85,1.7,61.6.5,60,.1,56.5-.9,43-.9,30-.9S3.5-.9,0,.1C-1.6.5-2.85,1.7-3.34,3.3c-.9,3.5-1,11.5-1,15.5s.1,12,1,15.5Z"
                            />
                            <path fill="#fff" d="M 45,24 27,14 27,34" />
                        </svg>
                    </div>
                </div>
            );
        case "pdf":
            if (options && options.renderActualFile) {
                // embed pdf
                return (
                    <iframe
                        src={media.media?.file}
                        className="w-full h-48"
                    ></iframe>
                );
            }
            return (
                <div className="w-36 h-48 rounded bg-red-500 flex flex-col justify-between">
                    <div>
                        <div className="p-1 mt-1 ml-1 rounded bg-gray-900 text-xs text-white inline-block">
                            PDF
                        </div>
                    </div>
                    <div className="text-sm p-1 truncate text-white">
                        {media.media?.originalFileName}
                    </div>
                </div>
            );
        default:
            return null;
    }
};

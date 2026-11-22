
/* =====================================
   CLOUDINARY UPLOAD
===================================== */

function uploadReceipt(file) {

    return new Promise((resolve, reject) => {

        const isPDF =
            file.mimetype === "application/pdf";

        const resourceType =
            isPDF ? "raw" : "image";

        const extension =
            isPDF ? ".pdf" : "";

        const publicId =
            `receipt_${crypto.randomUUID()}${extension}`;

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "creative-hub/receipts",

                public_id: publicId,

                resource_type: resourceType,

                type: "authenticated",

                overwrite: false,

                unique_filename: false,

                use_filename: false
            },

            (error, result) => {

                if (error) {
                    return reject(error);
                }

                resolve(result);

            }
        );

        stream.end(file.buffer);

    });

}


/* =====================================
   CLOUDINARY CLEANUP
===================================== */

async function deleteReceipt(
    publicId,
    resourceType = "image"
) {

    try {

        await cloudinary.uploader.destroy(
            publicId,
            {
                resource_type: resourceType,

                type: "authenticated",

                invalidate: true
            }
        );

    } catch (error) {

        console.error(
            "Receipt cleanup error:",
            error.message
        );

    }

}

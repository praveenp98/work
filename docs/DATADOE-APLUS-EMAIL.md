# Email to DataDoe: A+ images (draft, Dec 8)

**To:** contact@datadoe.com
**Subject:** A+ images via Files API (4 questions) + one data request

Hi DataDoe team,

We're adding "put these images on my A+ page" to Rocco. From your hub and the action schema we have the flow as: POST /files (group APLUS_IMAGES, or sourceUrl import) → wait for UPLOADED → `fileId` in each image component → AMAZON_APLUS_CONTENT_VALIDATE → ADD with the ASIN → PUBLISH. Four things the docs don't settle:

1. **Image size vs crop.** Do you resize or crop the file to the module's size (e.g. 970×600 for STANDARD_HEADER_IMAGE_TEXT, 300×300 for STANDARD_SINGLE_IMAGE_HIGHLIGHTS), or must the uploaded image already be at least that size, with `imageCropSpecification` matching the area we want?
2. **sourceUrl import.** Is a public HTTPS image URL (PNG or JPG, under 32 MB) enough, or do you need the direct PUT upload for files we generate? Any content-type rules on the PUT?
3. **ASINs that already have A+.** If an ASIN already has a published A+ document, should we FIND it and send AMAZON_APLUS_CONTENT_UPDATE with the full document, or does PUBLISH of a new document with that ASIN replace the old one once Amazon approves it?
4. **VALIDATE.** Does it check image dimensions and the uploaded file, and is it free like a dry run?

**One data request (Dec 8, added):** we want to pick competitor ASINs to target where the seller's product wins on price, star rating or review count. Price we can get (AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND). Star rating and review count for an ASIN aren't in any action or table we can find. Amazon's Ads API has a product metadata endpoint (POST /product/metadata) that returns price, rating and review count for ASINs. Could you add it as a read action (e.g. AMAZON_ADS_PRODUCT_METADATA_FIND)? And does AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND (or another action) return Amazon's suggested product (ASIN) targets, not just keywords?

Also, one note: while testing we created a file record (APLUS_IMAGES, "probe.jpg") with no upload. It expires on its own; please delete it if that's easier.

Thanks,
Praveen
Rocco (rocco.works)

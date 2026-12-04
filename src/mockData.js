// src/mockData.js
// 模擬影像報告資料集

export const mockImagingReports = [
    {
        id: "report-001",
        title: "[Mock] CT-ABDOMEN & PELVIS (Recurrent Cervical Cancer)",
        category: "CT Abdomen & Pelvis",
        date: "2026-01-23",
        conclusion: `檢查項目:33070A_CT-ABDOMEN&PELVIS
         
IMPRESSION：
          C53.9_Malignant neoplasm of cervix uteri, unspecified
--------------------------------------------------------------------------------------
報告內容：

CT of chest and abdomen without contrast shows:
* Note: This is a non-enhanced CT, which is low in sensitivity and specificity for 
detection of some chest and abdominal lesions.
* Port-A catheter in place.
* Several new nodules at bilateral lungs, suspect metastases. The largest one is 5.7mm in 
size at RUL. (Srs:3 Img:20)
* A non solid nodule at LUL lung, 5.7mm in size and no interval change compared with 
previous CT study on 2024-07-01. (Srs:3 Img:30)  
* Mild right pleural effusion.
* No definite enlarged mediastinal or supraclavicular LN.
* Unremarkable of pulmonary artery and aorta.

* Multiple new lobular iso or low density lesions at RUQ abdomen with compression of liver 
surface, up to 4.3cm in size, favor tumor seedings (peritoneal carcinomatosis).
* A right lobe liver nodule at S8, no interval change in size, favor hemangioma. (Srs:2 
Img:47)
* Several small liver cysts. 
* No definite space occupying lesion in the spleen, pancreas, bilateral kidneys and adrenal 
glands.
* Gallbladder stone.
* Small right renal cysts.
* S/P bilateral double J in place, without hydronephrosis.
* Multiple lobular tumors at pelvis, compatible with recurrent cervical cancer. Mild 
progressive change compared with previous CT study on 2024-12-03. 
* The tumors suspect invade urinary bladder and rectum.
* S/P total hysterectomy.
* No definite bowel obstruction.
* Little ascites.
* No definite enlarged paraaortic LN.
* Lumbar spondylosis with spurs formation. 
* No obvious bone metastasis of visible bony structures. 

IMP:
1. Compatible with recurrent cervical cancer, mild progressive change. 
2. The tumors suspect invade urinary bladder and rectum.
3. Multiple new lesions at RUQ abdomen with compression of liver surface, up to 4.3cm in 
size, favor tumor seedings (peritoneal carcinomatosis).
4. A hemangioma at S8 of right lobe liver, no interval change. 
5. Suspect new lung metastases. The largest one is 5.7mm in size at RUL.
6. A non solid nodule at LUL lung, no interval change.
7. Mild right pleural effusion.`
    },
    {
        id: "report-002",
        title: "[Mock] CT-CHEST (Breast Cancer Follow-up)",
        category: "CT Chest",
        date: "2026-01-23",
        conclusion: `影像報告結果(imgResult):
檢查項目:33070D_CT-CHEST
         照會資料：

IMPRESSION：
          C50.912_左側女性乳房未明示部位惡性腫瘤
          E78.5_Hyperlipidemia, unspecified
          C50.912_左側女性乳房未明示部位惡性腫瘤
--------------------------------------------------------------------------------------
報告內容：
Chest CT without IV contrast enhancement
## Patient did not receive contrast medium administration. Tissue perfusion and vascular 
patency could not be evaluated and subtle lesion might be under estimated.
(Compared with 20241105 CT.)

> A case with left breast cancer s/p C/T, PM+ALND and R/T.
  s/p chemo-port insertion.
> Clips retention and infiltrative density over UOQ of left breast to axillary region, c/w 
post OP change. As compared with 20241105 CT, stable condition is noted. Suggest follow 
up.
> Increased interstitial infiltration, GGOs and slight fibrotic change over anterior aspect  
over LUL and LLL, r/i post R/T change with radiation penumonitis. Regressive cha... #21) and RLL(#30,32) slightly increased in size as compared 
with 20241105 CT. Lung metastasis could not be ruled out.

> 2-3mm nodules at RUL(Ser3 #16), RML(#28) and LLL(#23) are stable in size.
> No enlarged LNs over mediastinum and bilateral axillary region. 
> A low attenuation nodules over right lobe of thyroid gland, stable in size.
> Stable size of the thymus, r/i thymic rebound hyperplasia.
> Fatty liver change 
> DJD change of thoracic and lumbar spine with osteophytes formation. 

IMP:
1. Left breast cancer s/p C/T, PM+ALND and R/T. As compared with 20241105 CT, stable local 
condition over the left breast.
2. Small nodules at RUL(Ser3 #21) and RLL(#30,32) slightly increased in size as compared 
with 20241105 CT. Lung metastasis could not be ruled out.
3. r/i left lung radiation pneumonitis, regressive change 
4. r/i thymic rebound hyperplasia, stable in size`
    }
];

// 保留向後相容性
export const mockImagingReport = mockImagingReports[0];
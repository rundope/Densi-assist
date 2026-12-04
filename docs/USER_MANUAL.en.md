# Densi-assist User Manual

**English** · [한국어](USER_MANUAL.ko.md) · [日本語](USER_MANUAL.ja.md) · [简体中文](USER_MANUAL.zh-CN.md)

Densi-assist measures the intensity of bands in gel and western blot images and turns it into numbers.
It runs in a web browser, and **images are never sent to any server — everything is processed on your own computer.**
You can open it from a web address, or use it without installing anything by **double-clicking the `Densi-assist.html` file**.

- Version: 0.3
- Recommended browsers: Chrome, Edge (latest version)

> **About the screen language**
> The app's screens are in Korean. In this manual, on-screen labels are written **in Korean exactly as they appear**, followed by an English translation in parentheses — for example **분석** (Analyze). Look for the Korean text on screen.

---

## Contents

1. [Workflow at a glance](#1-workflow-at-a-glance)
2. [Screen layout](#2-screen-layout)
3. [Adding images](#3-adding-images)
4. [① Select — check the image](#4--select--check-the-image)
5. [② Lane — set up lanes](#5--lane--set-up-lanes)
6. [③ Band — set up bands](#6--band--set-up-bands)
7. [Baseline — set the floor line](#7-baseline--set-the-floor-line)
8. [Viewing results and exporting to Excel](#8-viewing-results-and-exporting-to-excel)
9. [Working with multiple images](#9-working-with-multiple-images)
10. [Saving and opening](#10-saving-and-opening)
11. [Keyboard shortcuts](#11-keyboard-shortcuts)
12. [Tips for good results](#12-tips-for-good-results)
13. [FAQ](#13-faq)
14. [Glossary](#14-glossary)

---

## 1. Workflow at a glance

```
Add images → ① Select → ② Lane → ③ Band → Results
```

| Step | What you do | Required |
|---|---|---|
| Add images | Drag and drop gel images (several at once is fine) | ✔ |
| ① **이미지 준비** (Prepare image) | Check the band color (dark/light) and image adjustment (gamma, smoothing) | ✔ (mostly automatic) |
| ② **레인** (Lane) | Draw lanes, or use **레인 검출 (Auto)** (Detect lanes) | ✔ |
| ③ **밴드** (Band) | Draw bands, or use **밴드 검출 (Auto)** (Detect bands); adjust tilt | ✔ |
| Baseline | Choose how the floor line under the bands is drawn | The default (Rolling ball) is usually enough |
| **결과** (Results) | Check area and %, export to Excel | ✔ |

Fastest route: **add images → ② 레인 → 레인 검출 (Auto) → ③ 밴드 → 밴드 검출 (Auto) → 결과 tab**

---

## 2. Screen layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Densi-assist  [project]    [ A ]                 ↶ ↷   [ B ]   ?         │
├──────────────────────────────────────────────────────────────────────────┤
│ C  image strip:  [thumb] [thumb] [thumb] ...                [+]          │
├──────────────────────────────────────────────────────────────────────────┤
│ D  (1)━━(2)──(3)──(4)    "To do now: ..."            [ Next → ]          │
├───────────────────┬──────────────────────────────────────────────────────┤
│                   │ [▢][▦]                                               │
│                   │ ──────────────────────────────────────────────────── │
│        H          │                                                      │
│   settings panel  │              image with lanes and bands              │
│                   │                                              [ E ]   │
│                   │ ──────────────────────────────────────────────────── │
│                   │              G  (profile graph)                      │
└───────────────────┴──────────────────────────────────────────────────────┘
```

| Area | On screen | Description |
|---|---|---|
| **A** Tabs | **분석** / **결과** | **Analyze** (measuring) and **Results** (results sheet, export) |
| **B** Project menu | **프로젝트 ▾** | Add images, new project, save/open, demo |
| **C** Image list | **이미지 N** | Images you added. Click one to open it. Double-click a name to rename it |
| **D** Step bar | **1 이미지 준비 › 2 레인 › 3 밴드 › 4 결과** | Prepare image › Lane › Band › Results. Click a large step or the blue **다음** (Next) button to move on. The current step is blue, finished steps get a green check, and a **지금 할 일** (To do now) line tells you what to do. Panel H opens that step's items. When you click a card in the left panel, the Spoonbill bubble switches to **what to do in that function** (e.g. "지금: 베이스라인" (Now: Baseline)) and adds "다 됐거나 이 기능을 쓰지 않으면 → 다음" (If you are done or don't use this function → Next). |
| — Image view | | Lanes (magenta, blue when selected) and bands (orange) are drawn on the image |
| **E** Zoom buttons | | Bottom right of the image: zoom out, zoom in, fit to screen, 1:1 actual size. The mouse wheel also zooms. To move a zoomed-in image, **hold the right mouse button and drag** (a yellow tip appears the first time you zoom in) |
| **G** Profile graph | | Intensity along the selected lane from top to bottom. One peak = one band |
| **H** Settings panel | | Shows only the functions for the current step, each in a **numbered, bordered card**. One card = the range you can adjust for that function. The card you are working in gets a blue border. Click **?** next to a name for an explanation |
| ↶ ↷ | | Undo / redo (Ctrl+Z / Ctrl+Shift+Z) |

The settings panel (H) cards per step: **① 이미지 준비** (Prepare image): 1 **밴드 색** (Band color) · 2 **이미지 보정** (Image correction) · 3 **배경 제거** (Background removal) / **② 레인** (Lane): one **레인** card / **③ 밴드** (Band): 1 **배경 제거** (Background removal) · 2 **베이스라인** (Baseline) · 3 **밴드** (Bands).

> New to the app? Use **프로젝트 ▾ → 데모 프로젝트 만들기** (Create demo project), or **데모 프로젝트로 둘러보기** (Explore with demo project) on the start screen, to open a project with three sample images.

---

## 3. Adding images

**Method 1.** On the start screen, drag files onto the dashed box, or click the box to choose files.
**Method 2.** While working, click **+ 추가** (Add) in the image strip at the top, or drop files anywhere in the window.
**Method 3.** Paste a copied image (screen capture, copied from another program, or an image file copied in Explorer) with **Ctrl+V** in the app window. Screenshots are usually 8-bit, so original TIFF files give more accurate quantification. Instead of the keyboard, you can click the **복사한 이미지 붙여넣기** (Paste copied image) button on the start screen, or the same item in the project menu. If the browser asks for clipboard access, choose Allow.

- You can add several images at once.
- Supported formats: **TIFF** (8/16/32-bit, multi-page), **PNG** (including 16-bit), **JPG**, BMP

| Format | Recommendation |
|---|---|
| Original **16-bit TIFF** from the imager | ◎ Best. Both faint and strong bands are measured accurately |
| 8-bit TIFF / PNG | ○ Usable |
| JPG | △ Compression changes pixel values, so it is not recommended for quantification (a warning is shown) |

> Lanes must run **vertically**. Rotate images with horizontal lanes before adding them.

---

## 4. ① Select — check the image

After you add an image you start at **① 이미지 준비** (Prepare image). The original and the **adjusted image** are shown side by side, and changing the **① 이미지** (Image) settings on the left (color → gray, tilt, gamma, smoothing, background removal) updates the right-hand image immediately. The right-hand image is the original with those settings applied, and it is used for all calculations in ② Lanes, ③ Bands and ④ Results. **밴드 색** (Band color) is used only for the calculation, so the picture looks like the original. When you are ready, click **다음: 레인 잡기** (Next: Lanes) at the top right.

### Band color

| Option on screen | When to use |
|---|---|
| **밝은 배경에 어두운 밴드** (Dark bands on a light background) | Coomassie/silver stains, most chemiluminescence images (**default, suggested automatically**) |
| **어두운 배경에 밝은 밴드** (Light bands on a dark background) | Fluorescence images |
| **어두운 밴드, 광학 밀도(OD)로 변환** (Dark bands, convert to optical density) | Film scans, transmitted-light scans |

A suitable option is suggested as soon as the image is added, so you can usually leave it as is.

### Image adjustment (gamma · smoothing)

- **감마 (밝기 조절)** (Gamma, brightness): changes the brightness curve so faint bands are easier to see. 1 is the original brightness.
- **부드럽게 (노이즈 제거)** (Smoothing, noise removal): a blur (0–3 px) that reduces dotted patterns and noise.
- The **측정에도 적용** (Apply to measurements) check box next to each slider is on by default, so bands are measured on the adjusted image. Turn it off to apply the change to the display only.
- **배경 제거된 이미지로 보기** (View background-removed image): shows the result of ② Background removal on screen.

> **If gamma is applied to measurements**, the ratios between bands can differ from the real ratios of the amounts. For that reason, when gamma is not 1 the results and the Excel file carry a note. For accurate comparisons keep gamma at 1 or turn the check box off.

#### Smoothing before / after

This image was reduced to 16 gray levels and shows a dotted (dithering) pattern. Images copied from PowerPoint or screenshots are sometimes this rough. Left: **0**, right: **1.5 px**.

| Smoothing 0 (before) | Smoothing 1.5 px (after) |
|---|---|
| ![Before smoothing](images/smoothing-before.png) | ![After smoothing](images/smoothing-after.png) |

> **Note**: larger values can reduce the area of narrow bands (about 3–6% at 1.5 px on a sample image). Process all images of one comparison with **the same value**. The setting is recorded on the Excel "설정" sheet. Whenever possible, use the original TIFF for the most accurate results.


### Image tilt correction

If the whole image is slightly rotated, you can rotate it by −10° to +10° (**기울기 보정**, tilt correction).

---

## 5. ② Lane — set up lanes

Click **② 레인** (Lane) at the top. The top of the left panel shows **three numbered steps** (1 set lanes → 2 adjust position and width → 3 enter sample names), and the yellow Spoonbill speech bubble says the same. There are three ways to set lanes.

| Method | What it does |
|---|---|
| **끌어서 그리기** (Drag to draw) | Drag on an empty part of the image to draw a lane of that size |
| **클릭해서 추가** (Click to add) | A single click on an empty spot adds a lane of the same size as the selected lane (or the last lane) at that spot |
| **레인 검출 (Auto)** (Detect lanes) | Finds lanes automatically, including lanes that touch each other and size-marker (ladder) lanes. The button is in the left panel and in the toolbar above the image |

> **Automatic detection can miss lanes.** After detecting, compare the lane count with the image, and draw any missing lane yourself by clicking or dragging.

### Moving and resizing lanes

You can do this right away without switching tools.

- **Move**: drag the inside of a lane. Hold **Shift** while dragging to move horizontally only.
- **Resize**: hover over the top, bottom, left or right edge of a lane until the cursor changes to an arrow, then drag. Only that edge moves.
- **Delete**: select the lane and press **Delete**, or use the trash icon in the ③ Lanes table on the left.
- **Delete all**: click **레인 모두 삭제** (Delete all lanes) in the toolbar above the image to remove every lane in this image and the bands inside them. Use **되돌리기** (Undo) in the notice or Ctrl+Z to restore them.
- **Next/previous lane**: **← →** keys.

### ③ 레인 (Lanes) settings (left panel)

| Item on screen | Description |
|---|---|
| **레인 폭** (Lane width) | Adjust the width with the slider |
| **모든 레인 크기를 같게** (Make all lanes the same size) | When on, all lanes always share the same **width and top/bottom ends**. Moving one lane up or down or dragging its border updates the others too. Turning it on matches all lanes to the selected lane (recommended) |
| **양옆 가장자리 제외** (Exclude side edges) | Measures only the middle of the lane, leaving out a percentage at both sides. Useful when band ends are smeared or curved (shown as dotted lines on the image) |
| **레인 폭 방향 값 합치기** (Combine values across lane width) | **평균** (Mean): average of the pixels in each row (usual) / **중앙값** (Median): less affected by dust and spots |
| **샘플 이름** (Sample name) | Type in the table, or use **엑셀에서 붙여넣기** (Paste from Excel) to paste a whole column at once (from the leftmost lane) |
| **제외** (Exclude) | Checked lanes are left out of the results |

> **Always enter sample names.** They appear as-is in the **샘플** (Sample) column of the results sheet and the Excel file. Use the same name for the same sample across images so it is easy to group them in Excel.

### ② 배경 제거 (Background removal, optional)

Use this only when the **whole** image has strong stains or shading. Usually leave it on **사용 안 함** (Off) and rely on the baseline.

> The same background removal card is also at the top left of the **③ 밴드** (Band) step (**1 배경 제거**, same setting). It is for when you want to **adjust once more** the background removal already applied here, after setting bands and looking at the graph. Changes recalculate the areas right away.

- Choose a method
  - **롤링볼 / 파라볼로이드** (Rolling ball / Paraboloid): sets the whole background to 0 (ImageJ style). The picture turns white, but the lane baseline is still applied separately for measurement.
  - **상수 빼기** (Subtract constant): subtracts one background value from the whole image. **기준 위치** (Reference position, %) is how much of the low-signal end is treated as background.
  - **얼룩만 고르게** (Even out blotches only): evens out brightness blotches and **keeps the overall brightness**. The gentlest method.
- **강도** (Strength, %): how much of the estimated background is subtracted. 100% subtracts all of it, 30% only part. Lower it when you want only a slight removal.
- **반경** (Radius): larger than the widest band
- **잡티 무시** (Ignore specks): before estimating the background, slightly blurs the image in 3×3 pixel blocks so small dust and noise dots do not pull the background down. **Off by default** (ImageJ turns it on by default). On noisy images (8-bit screenshots etc.) it can cut into faint bands, so compare the results with it on and off.

---

## 6. ③ Band — set up bands

Click **③ 밴드** (Band) at the top. Two large buttons appear in the toolbar above the image. The left panel is split into three cards: **1 배경 제거** (Background removal) · **2 베이스라인** (Baseline) · **3 밴드** (Bands). (The step's subtitle is **측정 영역 설정** (Set measurement regions).)

| Button | What it does |
|---|---|
| **밴드 그리기** (Draw bands) | On the image: drag **up/down** inside a lane / on the graph below: drag **left/right** |
| **밴드 검출 (Auto)** (Detect bands) | Finds the bands in all lanes automatically |
| **▾** (right next to Detect bands) | Opens the auto-detection settings. Change **작은 밴드도 찾기** (Also find small bands: peaks above this % of the largest band count as bands; lower finds fainter bands) and **밴드 경계** (Band edge: where the signal falls below this % of the peak height is the band end; lower makes bands wider), then click **이 설정으로 밴드 검출 (Auto)** (Detect bands with these settings). Detecting again replaces the current bands; undo with Ctrl+Z if needed |

### Adjusting bands

| What you want | How |
|---|---|
| Move a band | Drag the band up or down on the image |
| Change a band's range | Drag its top or bottom edge on the image, or drag the vertical lines on the graph left or right |
| **Band tilt** | Select a band and **two circles** appear above its ends. Drag the left or right circle up or down to slant the band |
| Enter tilt as a number | The **기울기** (Tilt) column in the **3 밴드** (Bands) card table on the left (height difference between the left and right ends, in px) |
| Delete a band | Select it and press **Delete** |

> **Tilt is set for each band separately.** When bands run at a slant on an SDS-PAGE gel, matching the tilt makes the measurement follow that direction, so peaks do not smear and results are more accurate. The black line in the graph below changes to match the tilt.

### Reading the profile graph

```
 Intensity
   │        ╭╮
   │   ╭╮   ││        ← black line: intensity along the lane
   │  ╱  ╲ ╱  ╲
   │─○────○────○───   ← orange dotted line: baseline (floor line); ○: band start/end points
   └──────────────── top of lane → bottom
        band 1  band 2    orange-filled area = band area
```

- The image strip above the graph is the selected lane laid on its side, so positions line up with the graph.
- Each peak shows the band number and **% (its share within that lane)**.
- Hover over the graph to see position, profile, baseline and signal values at the top right.
- **그래프 이미지 저장 (N장)** (Save graph images): button at the top right of the graph. Saves every lane's graph as **one PNG per lane** (1600×1000, with title, lane strip, profile, baseline and band areas). In Chrome and Edge, **choose a folder** and the files are saved there; browsers without folder selection (Firefox, Safari, etc.) download a single zip file. File names look like `imagename_레인01_samplename.png`.
- **그래프 보기** (Graph view) switch (blue-bordered buttons at the top right of the graph): **선택 레인** (Selected lane) shows one lane large, and **전체 레인 비교** (Compare all lanes) shows small graphs and bands of every lane side by side. Useful for checking that the baseline and bands are set similarly in each lane. The Spoonbill bubble also points to these two views.

### 3 밴드 (Bands, left panel card)

- Band table for the selected lane: **#**, **기울기** (Tilt), **면적** (Area, shown to 3 decimal places), **레인 내 비율** (Share of lane)
- **선택된 레인 복사** (Copy selected lane): copies the selected lane's table → paste into Excel (full, unrounded values)
- **레인 전체 복사** (Copy all lanes): copies the bands of every lane in this image at once

---

## 7. Baseline — set the floor line

The **baseline** is the **floor line** under the bands in the graph. The area above it is the band value (area).

> **Background removal vs. baseline**
> - Background removal: removes stains and shading from the **whole image** (optional).
> - Baseline: sets the floor line in the graph **for each lane** (always used).

Choose a method (**방법**) in the **2 베이스라인** (Baseline) card on the left in the ③ Band step. The method applies to **all lanes in this image**.

| Method on screen | Description | When |
|---|---|---|
| **Rolling ball / disk (1D)** (default) | Rolls a ball along the underside of the graph; its path is the baseline | Most cases |
| **Top-hat** | Shaves off peaks with a flat bar | Background is almost flat |
| **Rubber band** | Like a rubber band stretched under the graph | Bands are reasonably well separated |
| **SNIP** | Shaves peaks with a gradually widening window | Many bands of varying width |
| **이동 중앙값 + Gaussian** (Moving median) | Median over a wide window | Sparse bands with lots of noise |
| **수동 (밴드 시작·끝점)** (Manual: band start/end points) | Joins each band's start and end points with a straight line | You want to set the baseline yourself |
| **없음** (None) | Baseline is 0 | Background has already been removed well enough |

Click **?** next to **방법** (Method) to see the selected method's description, **이럴 때** (When to use) and **주의** (Caution). The text changes with the method.

### Rolling ball "ball size"

A ball that is too small reaches into the peaks and **cuts away part of the band**; one that is too large **leaves background behind**.
Set it **larger than the widest band**. It is set as a percentage of the lane length, and the actual px value is shown next to it.

### Drawing the baseline manually

1. Choose **수동 (밴드 시작·끝점)** as the baseline method in the left panel.
2. The **circles** at both ends of each band in the graph become larger.
3. Drag a circle:
   - **horizontally** → band start/end position
   - **vertically** → floor height at that point
4. **Right-click** a circle to return that point's height to automatic (the valley value at that position).

> A manual baseline joins two points with a **straight line**. Switching from Rolling ball (a curve) may change the area slightly.

### Scope

- The baseline always uses the same method for **all lanes in this image** (per-lane settings were removed).
- With several images, the **모든 이미지에 같은 베이스라인** (Same baseline for all images) button applies the same setting to every image in the project (to keep results consistent).
- If you open an older project with per-lane settings, a note with a **지금 합치기** (Merge now) button appears.

### Where the baseline is above the graph

Where the baseline (orange dashed line) rises above the profile (black line), "signal − baseline" is negative. This is usually noise, or the baseline set too high in a valley between bands. The **?** next to the name explains the same.

- **0으로 계산** (Count as 0, recommended): that part counts as 0 and is not added to the area
- **빼서 계산** (Subtract): negative values are added as they are, so the area shrinks by that amount. With noise spread evenly up and down this can be more accurate on average

If such parts look wide, first try changing the baseline method or radius rather than this setting.

---

## 8. Viewing results and exporting to Excel

Click the **결과** (Results) tab at the top.

### Results screen (image on the left, sheet on the right)

**Each image has its own sheet.** Switch images with the **sheet tabs** at the bottom (the number next to a tab = band count).

- **Left**: the image with its lanes (numbered) and bands drawn on it. Bands of the rows selected in the sheet are highlighted **in blue**; bands hidden by a filter are faded. **Click a band on the image** to select its row (the area cell) in the sheet. The selected band's lane, sample and area appear below, and **분석 화면에서 열기** (Open in Analyze) takes you to that band to edit it.
- **Right sheet**: one row is one band.

| Column | Meaning |
|---|---|
| **#** | Row number |
| **레인** (Lane) | Lane number counted from the left |
| **샘플** (Sample) | Lane name (set in ② Lane) |
| **밴드** (Band) | Band number in the lane, counted from the top |
| **면적** (Area) | Area above the baseline = the band value. Shown on screen to **3 decimal places** |
| **레인 내 비율** (Share of lane) | This band's share when the total band area of the lane is 100% |
| **비고** (Notes) | "포화 N px" (Saturated N px) if there are saturated pixels — the value may be lower than the true value |

Bands of the same lane share a background color; from the second row of a lane on, the lane and sample are shown in gray. Tilt is not shown in the sheet; it is included only in Excel/CSV.

**Selecting cells (like Excel)**

| Action | Result |
|---|---|
| Click or **drag** over cells | Select one or more cells |
| **Shift+click**, **Shift+arrow keys** | Extend the selection |
| Arrow keys, Enter, Tab | Move the selected cell |
| Click or drag **row numbers (#)** | Whole rows |
| Click a **column heading** | Whole column (the column name is copied too) |
| **#** at the top left, or **Ctrl+A** | The whole sheet |
| **Ctrl+C** | Copy the selected cells → paste into Excel (unrounded values) |

When cells are selected, the bar below shows the **selection size, count of numbers, sum and average** (area and share cells only).

**Sort and filter**: click **▾** next to a column heading.
- Sort: smallest → largest / largest → smallest (or alphabetical). "정렬 해제" (Clear sort) restores the original order.
- Lane, sample, band, notes: show only the values **checked in the list** (searchable).
- Area, share of lane: filter by **at least / at most** values.
- A filtered column shows a blue funnel instead of ▾. **필터 모두 해제** (Clear all filters) at the top removes them all. Filters and sorting are remembered per sheet (image).

| Button | Result |
|---|---|
| **엑셀 저장** (Save Excel) | An `.xlsx` file (all images). Sheets: bands (including tilt, position, Rf, height, Volume) and **설정** (Settings: file information and all analysis settings — a record for reproducing the same results later) |
| **CSV 저장** (Save CSV) | A CSV file that keeps Korean text intact (all images) |
| **표 복사** (Copy table) | Copies **the rows visible in this sheet** (filters and sort applied) with all columns |

> **Display and saved values differ.** On screen, areas are rounded to 3 decimal places for readability, but **Ctrl+C, 표 복사, CSV and Excel contain the full, unrounded values**. Do your calculations with the copied or exported values.

### Area and share of lane

| Value | Meaning |
|---|---|
| **면적** (Area) | The area above the baseline: the lane-width average summed from top to bottom |
| **레인 내 비율** (Share of lane) | Share of the total band area in that lane (Excel column: 레인 내 비율(%)) |
| Volume (Excel) | Area × lane width used (px). Corresponds to integrated density |

---

## 9. Working with multiple images

You can analyze several gels from one experiment together in **one project**.

1. Add all the images.
2. Click **▦** (grid view) at the top to see every image with its lanes and bands on one screen.
3. Click **모든 겔 자동 분석** (Auto-analyze all gels) to find lanes and bands in all images at once.
4. Check the lane positions and **sample names** in each image. Give the same sample **exactly the same name**.
5. To use the same processing settings everywhere, use **이 겔의 처리 설정을 모든 겔에 복사** (Copy this gel's processing settings to all gels) at the bottom of the **3 밴드** (Bands) card.
6. For gels loaded in the same layout, use **레인 배치를 다른 겔로 복사** (Copy lane layout to another gel) in ③ Lanes to copy lane positions and sample names.
7. View and export the values of all images together on the Results tab.

---

## 10. Saving and opening

### Auto-save

Your work is **saved automatically in this browser** (the top bar shows **브라우저에 저장됨**, "Saved in browser"). You can close the window and continue later.

> If you clear site data in the browser's "Clear browsing data", the auto-saved work is deleted too. Save important work as a file, as described below.

### Project file (.densi)

In the **프로젝트 ▾** (Project) menu:

| Menu item | What it does |
|---|---|
| **프로젝트 파일로 저장** (Save as project file) | Downloads the original images and all settings as a single `.densi` file. Use it to move work to another computer or share it with colleagues |
| **프로젝트 파일 열기…** (Open project file…) | Opens a `.densi` file (you can also drop it onto the window) |
| **저장된 프로젝트 열기…** (Open saved project…) | Opens or deletes other projects auto-saved in this browser |
| **새 프로젝트** (New project) | Starts an empty project |

---

## 11. Keyboard shortcuts

| Key | Action |
|---|---|
| **V** / **L** / **B** | ① Select / ② Lane / ③ Band |
| **Esc** | Back to ① Select |
| **← →** | Previous / next lane |
| **Delete** | Delete the selected band (or the lane if no band is selected) |
| **F** | Fit the image to the screen |
| Mouse wheel | Zoom in / out |
| Right (or middle) mouse button drag, **Space** + drag | Move a zoomed-in image |
| **Shift** + drag a lane | Move horizontally only |
| **Ctrl+Z** / **Ctrl+Shift+Z** (Ctrl+Y) | Undo / redo |
| **1** / **2** | Analyze / Results tab |

---

## 12. Tips for good results

1. **Use the original 16-bit TIFF.** JPGs and screenshots have altered values.
2. **Avoid saturation.** A saturated band has its top clipped and is measured lower than it really is. If you see the **포화** (Saturated) mark, retake the image with a shorter exposure.
3. **Keep all lanes the same width.** Turn on **모든 레인 크기를 같게**.
4. **Use one baseline method.** For images you compare, use the same method with **모든 이미지에 같은 베이스라인** (Same baseline for all images).
5. **Make the ball big enough.** If the Rolling ball size is smaller than the bands, the bands get cut. Use **전체 레인 비교** to check that the baseline runs under the bands.
6. **Match the tilt of slanted bands.** The correct tilt is the one that makes the peak sharpest.
7. **Name samples accurately.** Only lanes with the same name are grouped in the results.

---

## 13. FAQ

**Q. Can I use it without installing anything?**
A. Yes. Double-click **`Densi-assist.html`** (or `index.html`) in the program folder and it opens in Chrome or Edge. The whole program is inside this one file, so you can copy just this file and use it.
Work is auto-saved in the browser even when you open it as a file, but for important work keep a `.densi` file with **프로젝트 ▾ → 프로젝트 파일로 저장**.

**Q. I opened the file and it says "이미지 처리 모듈을 불러오지 못했습니다" (Could not load the image processing module).**
A. The browser blocked some features of a page opened as a file. Open it with the latest Chrome or Edge, or use the company website address instead.

**Q. I changed the gamma but the measured values did not change.**
A. That is expected. Gamma and brightness only affect the display. See [section 4](#4--select--check-the-image).

**Q. 레인 검출 (Auto) finds the wrong lanes.**
A. First check that the **band color** setting in ① Image is correct. If it is still off, drag the lanes into place or draw them yourself. For gels with almost no gap between lanes, draw one lane by dragging, then **click once** at each neighboring position to add lanes of the same size quickly.

**Q. Too many (or too few) bands are detected.**
A. Open **▾** next to **밴드 검출 (Auto)** (Detect bands) at the top center, and raise the **작은 밴드도 찾기** (Also find small bands) value to find fewer, or lower it to find more. Select any unwanted band and press **Delete**.

**Q. What is the unit of the area value?**
A. It is a relative unit that depends on the image and exposure. Interpret it as a comparison within the same image, or as a value relative to a reference sample.

**Q. Are my images uploaded to a server?**
A. No. All processing happens in the browser on your computer. Only the program files are downloaded and run.

**Q. I deleted something by mistake.**
A. Press **Ctrl+Z** (or ↶ at the top) to undo. Right after a deletion you can also use the **되돌리기** (Undo) button in the notification.

---

## 14. Glossary

| Term | Meaning |
|---|---|
| Lane (레인) | A vertical track where one sample ran |
| Band (밴드) | A horizontal stripe in a lane where protein/DNA has collected and appears dark |
| Profile (프로파일) | The intensity curve measured along a lane from top to bottom |
| Baseline (베이스라인) | The floor line under the bands in the profile. The area above it is the band value |
| Area (면적) | The area of a peak above the baseline |
| Share of lane (레인 내 비율) | Share of the total band area within one lane |
| Saturation (포화) | So strong that it reached the maximum the camera can measure. Measured lower than the true value |
| Size marker / ladder (사이즈 마커) | A lane of standard bands with known molecular weights |

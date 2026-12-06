# إعداد المزامنة (للفني/البائع) - مرة واحدة لكل محل
1. أنشئ مشروع Firebase مجاني (console.firebase.google.com) خاص بالمحل.
2. Authentication → Sign-in method → فعّل **Email/Password**، وأضف مستخدم (بريد وكلمة سر) للمزامنة.
3. Firestore Database → أنشئ قاعدة (وضع Production).
4. Firestore → Rules، الصق ثم Publish (يسمح فقط للمستخدمين المسجلين بالتجميعة الخاصة بالنظام):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /shops/{shop}/pos_docs/{doc} {
      allow read, write: if request.auth != null;
    }
  }
}
```
5. Project settings → Your apps → Web app → انسخ كائن `firebaseConfig`.
6. في النظام: الإعدادات → المزامنة → الصق الكائن، اكتب معرّف المحل (إنجليزي، نفسه على كل الأجهزة)، ثم سجّل دخول المزامنة.
7. على كل جهاز: رمز جهاز مختلف في الإعدادات → الفاتورة والطباعة.
ملاحظة: Firestore المجاني يكفي لمحل صغير. مشروع Firebase كل محل منفصل (فصل بيانات العملاء).

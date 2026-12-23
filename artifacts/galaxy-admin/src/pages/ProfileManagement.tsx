import { useEffect, useState } from "react";
import {
  getAuth,
  updatePassword,
  updateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { getApp } from "firebase/app";

import { useAdmin } from "@/App";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

import {
  UserRound,
  Camera,
  LockKeyhole,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
} from "lucide-react";

export default function ProfileManagement() {
  const { adminUser, isDemo, showDemoBlock } = useAdmin();
  const { toast } = useToast();

  const auth = getAuth(getApp());
  const storage = getStorage(getApp());
  const currentUser = auth.currentUser;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);

  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  const [uploading, setUploading] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    setName(
      currentUser?.displayName ||
      adminUser?.name ||
      "Admin"
    );

    setEmail(
      currentUser?.email ||
      adminUser?.email ||
      ""
    );

    setPhotoURL(currentUser?.photoURL || "");
  }, [adminUser, currentUser]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Please select a valid image",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Image must be smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    setSelectedPhoto(file);
    setPhotoURL(URL.createObjectURL(file));
  };

  const handlePhotoUpdate = async () => {
    if (isDemo) {
      showDemoBlock();
      return;
    }

    if (!currentUser) {
      toast({
        title: "Please login again",
        variant: "destructive",
      });
      return;
    }

    if (!selectedPhoto) {
      toast({
        title: "Please select a photo first",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

    try {
      const imageRef = storageRef(
        storage,
        `adminProfiles/${currentUser.uid}/profile_${Date.now()}`
      );

      await uploadBytes(imageRef, selectedPhoto);

      const downloadURL = await getDownloadURL(imageRef);

      await updateProfile(currentUser, {
        photoURL: downloadURL,
      });

      setPhotoURL(downloadURL);
      setSelectedPhoto(null);

      toast({
        title: "Profile photo updated successfully ✅",
      });
    } catch (error) {
      console.error("Photo upload error:", error);

      toast({
        title: "Failed to update profile photo",
        description: "Please check Firebase Storage permissions.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePasswordChange = async () => {
    if (isDemo) {
      showDemoBlock();
      return;
    }

    if (!currentUser || !currentUser.email) {
      toast({
        title: "Please login again",
        variant: "destructive",
      });
      return;
    }

    if (
      !passwords.current ||
      !passwords.new ||
      !passwords.confirm
    ) {
      toast({
        title: "Please fill all password fields",
        variant: "destructive",
      });
      return;
    }

    if (passwords.new !== passwords.confirm) {
      toast({
        title: "New passwords do not match",
        variant: "destructive",
      });
      return;
    }

    const strongPassword =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!strongPassword.test(passwords.new)) {
      toast({
        title: "Weak password",
        description:
          "Use at least 8 characters with uppercase, lowercase, number and special character.",
        variant: "destructive",
      });
      return;
    }

    setChangingPassword(true);

    try {
      const credential = EmailAuthProvider.credential(
        currentUser.email,
        passwords.current
      );

      await reauthenticateWithCredential(
        currentUser,
        credential
      );

      await updatePassword(currentUser, passwords.new);

      setPasswords({
        current: "",
        new: "",
        confirm: "",
      });

      toast({
        title: "Password changed successfully ✅",
      });
    } catch (error: any) {
      console.error("Password change error:", error);

      let message = "Unable to change password.";

      if (
        error.code === "auth/wrong-password" ||
        error.code === "auth/invalid-credential"
      ) {
        message = "Current password is incorrect.";
      } else if (error.code === "auth/requires-recent-login") {
        message = "Please logout and login again, then try.";
      } else if (error.code === "auth/weak-password") {
        message = "Please choose a stronger password.";
      }

      toast({
        title: "Password update failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleReset = () => {
    setPasswords({
      current: "",
      new: "",
      confirm: "",
    });
  };

  return (
    <div className="min-h-full p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-bold text-foreground">
        Profile Management
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* PROFILE CARD */}
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5 md:p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg">
                Profile
              </h2>

              <Camera className="h-5 w-5 text-primary" />
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <div className="h-28 w-28 rounded-full overflow-hidden border-4 border-primary/20 bg-muted flex items-center justify-center">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt="Admin Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound className="h-14 w-14 text-muted-foreground" />
                  )}
                </div>

                <label
                  htmlFor="profile-photo"
                  className="absolute bottom-0 right-0 h-9 w-9 rounded-full bg-primary text-white flex items-center justify-center cursor-pointer shadow-md"
                >
                  <Camera className="h-4 w-4" />
                </label>

                <input
                  id="profile-photo"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoSelect}
                  disabled={isDemo || uploading}
                />
              </div>

              <p className="text-xs text-muted-foreground">
                Select profile photo (Max 5MB)
              </p>

              {selectedPhoto && (
                <Button
                  onClick={handlePhotoUpdate}
                  disabled={uploading || isDemo}
                  size="sm"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Save Profile Photo"
                  )}
                </Button>
              )}
            </div>

            <div className="space-y-2 text-center">
              <Label className="text-muted-foreground">
                Name
              </Label>
              <p className="font-semibold text-foreground">
                {name}
              </p>
            </div>

            <div className="space-y-2 text-center">
              <Label className="text-muted-foreground">
                Email
              </Label>
              <p className="font-medium text-foreground break-all">
                {email || "Email not available"}
              </p>
            </div>

            <p className="text-xs text-center text-muted-foreground">
              Name and email can only be changed by the main admin.
            </p>
          </CardContent>
        </Card>

        {/* CHANGE PASSWORD CARD */}
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5 md:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <LockKeyhole className="h-5 w-5 text-primary" />
              <h2 className="font-semibold text-lg">
                Change Password
              </h2>
            </div>

            <div className="space-y-2">
              <Label>Current Password</Label>
              <div className="relative">
                <Input
                  type={showPasswords ? "text" : "password"}
                  placeholder="Current Password"
                  value={passwords.current}
                  onChange={(e) =>
                    setPasswords({
                      ...passwords,
                      current: e.target.value,
                    })
                  }
                  disabled={isDemo || changingPassword}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type={showPasswords ? "text" : "password"}
                placeholder="New Password"
                value={passwords.new}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    new: e.target.value,
                  })
                }
                disabled={isDemo || changingPassword}
              />
            </div>

            <div className="space-y-2">
              <Label>Confirm New Password</Label>
              <Input
                type={showPasswords ? "text" : "password"}
                placeholder="Confirm New Password"
                value={passwords.confirm}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    confirm: e.target.value,
                  })
                }
                disabled={isDemo || changingPassword}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Password must contain at least 8 characters,
              including uppercase, lowercase, number and
              special character.
            </p>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handlePasswordChange}
                disabled={changingPassword || isDemo}
              >
                {changingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Password"
                )}
              </Button>

              <Button
                variant="outline"
                onClick={handleReset}
                disabled={changingPassword}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}

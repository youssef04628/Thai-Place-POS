import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Plus, Trash2, User, Shield, Edit2, X, Check, Lock } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";
import { useToast } from "@/components/ui/use-toast";
import { Badge } from "@/components/ui/badge";

const MANAGER_ACCESS_PIN = "9943"; // Change this to your manager access PIN

export default function StaffManagement() {
  const navigate = useNavigate();
  const { currentStaff } = usePOS();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: "", role: "server", pin: "" });
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  // If no staff logged in OR not a manager, require manager PIN
  const isManagerLoggedIn = currentStaff?.role === "manager";
  const [accessGranted, setAccessGranted] = useState(isManagerLoggedIn);

  const handlePinSubmit = () => {
    if (pinInput === MANAGER_ACCESS_PIN) {
      setAccessGranted(true);
      setPinError(false);
    } else {
      setPinError(true);
      setPinInput("");
    }
  };

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ["staff"],
    queryFn: () => base44.entities.Staff.list(),
    enabled: accessGranted,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Staff.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setShowForm(false);
      setForm({ name: "", role: "server", pin: "" });
      toast({ title: "Staff member added" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Staff.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setEditingId(null);
      setForm({ name: "", role: "server", pin: "" });
      toast({ title: "Staff member updated" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Staff.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast({ title: "Staff member removed" });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (form.pin.length !== 4) {
      toast({ title: "PIN must be 4 digits", variant: "destructive" });
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: { ...form, active: true } });
    } else {
      createMutation.mutate({ ...form, active: true });
    }
  };

  const startEdit = (s) => {
    setEditingId(s.id);
    setForm({ name: s.name, role: s.role, pin: s.pin });
    setShowForm(true);
  };

  // PIN gate screen
  if (!accessGranted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="bg-card border border-border rounded-2xl p-8 w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Lock className="w-7 h-7 text-accent" />
            </div>
            <h2 className="text-xl font-heading font-bold">Manager Access</h2>
            <p className="text-sm text-muted-foreground mt-1">Enter manager PIN to continue</p>
          </div>

          <div className="space-y-4">
            <Input
              type="password"
              value={pinInput}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                setPinInput(val);
                setPinError(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && handlePinSubmit()}
              placeholder="••••"
              maxLength={4}
              className={`text-center text-2xl tracking-[0.5em] font-mono bg-secondary ${pinError ? "border-destructive" : ""}`}
              autoFocus
            />
            {pinError && (
              <p className="text-destructive text-sm text-center">Incorrect PIN. Try again.</p>
            )}
            <Button onClick={handlePinSubmit} className="w-full">
              Unlock
            </Button>
            <Button variant="ghost" onClick={() => navigate("/")} className="w-full text-muted-foreground">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(currentStaff ? "/pos" : "/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-heading font-bold">Staff Management</h1>
        </div>
        <Button size="sm" onClick={() => { setShowForm(true); setEditingId(null); setForm({ name: "", role: "server", pin: "" }); }} className="gap-1.5">
          <Plus className="w-4 h-4" />
          Add Staff
        </Button>
      </div>

      <div className="max-w-2xl mx-auto p-6">
        {showForm && (
          <div className="bg-card border border-border rounded-xl p-5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">{editingId ? "Edit Staff" : "Add New Staff"}</h2>
              <button onClick={() => { setShowForm(false); setEditingId(null); }}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter name"
                  required
                  className="bg-secondary mt-1"
                />
              </div>
              <div>
                <Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger className="bg-secondary mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="server">Server</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>4-Digit PIN</Label>
                <Input
                  value={form.pin}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setForm({ ...form, pin: val });
                  }}
                  placeholder="0000"
                  maxLength={4}
                  required
                  className="bg-secondary mt-1 text-center text-2xl tracking-[0.5em] font-mono"
                />
              </div>
              <Button type="submit" className="w-full gap-1.5">
                <Check className="w-4 h-4" />
                {editingId ? "Update" : "Add Staff Member"}
              </Button>
            </form>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : staff.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No staff members yet</p>
            <p className="text-sm mt-1">Add your first staff member above</p>
          </div>
        ) : (
          <div className="space-y-2">
            {staff.map((s) => (
              <div
                key={s.id}
                className={`bg-card border border-border rounded-lg p-4 flex items-center justify-between ${!s.active ? "opacity-50" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${s.role === "manager" ? "bg-accent/10" : "bg-primary/10"}`}>
                    {s.role === "manager" ? <Shield className="w-5 h-5 text-accent" /> : <User className="w-5 h-5 text-primary" />}
                  </div>
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className="text-[10px] capitalize h-5">{s.role}</Badge>
                      <span className="text-[10px] text-muted-foreground font-mono">PIN: {s.pin}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(s)} className="h-8 w-8">
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(s.id)} className="h-8 w-8 text-destructive hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
